import { GlazeFault, flattenErrors, toError } from '../errors.ts';
import type { GlazeFaultPhase } from '../errors.ts';
import { InputManager } from '../input/InputManager.ts';
import { ListenerRegistry } from '../listeners.ts';
import { PipelineRuntime } from '../pipeline/PipelineRuntime.ts';
import type { PipelineDescription } from '../pipeline/types.ts';
import type { Uniforms, UniformValue } from '../pipeline/Uniforms.ts';
import type { Pointer } from '../pointer/Pointer.ts';
import type { Clock } from '../time/Clock.ts';
import { FrameScheduler } from '../time/FrameScheduler.ts';
import type { FrameInfo } from '../time/types.ts';
import { clientDeltaToSceneDelta, clientToScenePoint } from '../view/coordinates.ts';
import type { Point2D } from '../view/types.ts';
import type { View } from '../view/View.ts';
import type { FrameContext } from './types.ts';

const DEFAULT_PAN_BUTTON = 1;
const DEFAULT_ZOOM_FACTOR = 1.1;

function assertZoomFactor(value: number): void {
    if (!Number.isFinite(value) || value <= 1) {
        throw new RangeError(`zoomFactor must be finite and greater than 1 (received: ${value}).`);
    }
}

function assertPanButton(value: number, hasPointer: boolean): void {
    if (!Number.isInteger(value) || value < 0) {
        throw new RangeError(`panButton must be a nonnegative integer (received: ${value}).`);
    }

    if (hasPointer && value === 0) {
        throw new RangeError(
            'panButton 0 is reserved for the pointer stroke; bind a different pan button.',
        );
    }
}

export interface ViewControlsOptions {
    readonly enablePan?: boolean;
    readonly enableZoom?: boolean;
    readonly panButton?: number;
    readonly zoomFactor?: number;
}

export interface EngineOptions {
    readonly canvas: HTMLCanvasElement;
    readonly pipeline: PipelineDescription;
    readonly uniforms: Uniforms;
    readonly clock: Clock | null;
    readonly view: View | null;
    readonly pointer: Pointer | null;
    readonly frameUniforms?: (context: FrameContext) => Record<string, UniformValue> | undefined;
    /**
     * Latest canvas-owned fault handler (#23). When absent, faults propagate through the caller (or
     * the asynchronous channel that invoked the operation).
     */
    readonly onError?: (fault: GlazeFault) => void;
    /** Notified once when the WebGL context is lost and scheduling pauses. */
    readonly onContextLost?: () => void;
    /** Notified after a successful in-place rebuild following a context restore. */
    readonly onContextRestored?: () => void;
}

interface RectSnapshot {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
}

function rectSnapshotOf(rect: RectSnapshot): RectSnapshot {
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

function sameRect(a: RectSnapshot | null, b: RectSnapshot): boolean {
    return (
        a !== null &&
        a.left === b.left &&
        a.top === b.top &&
        a.width === b.width &&
        a.height === b.height
    );
}

/** The Pointer controller stores client coordinates; scene conversion happens at frame time. */
function clientPointOf(event: PointerEvent | WheelEvent): Point2D {
    return { x: event.clientX, y: event.clientY };
}

function syncCanvasDrawingBuffer(canvas: HTMLCanvasElement): boolean {
    const rect = canvas.getBoundingClientRect();
    const devicePixelRatio = globalThis.devicePixelRatio || 1;
    const targetWidth = Math.max(1, Math.round(rect.width * devicePixelRatio));
    const targetHeight = Math.max(1, Math.round(rect.height * devicePixelRatio));

    if (canvas.width === targetWidth && canvas.height === targetHeight) {
        return false;
    }

    canvas.width = targetWidth;
    canvas.height = targetHeight;

    return true;
}

/**
 * `uFrameDelta` is the real, unscaled, unclamped presentation delta (#19, intentional): an idle or
 * hidden-tab gap is reported honestly and shaders own any domain-specific clamping.
 */
function createFrameEnvironment(context: FrameContext): Record<string, UniformValue> {
    const environment: Record<string, UniformValue> = {
        uResolution: [context.width, context.height],
        uTime: context.elapsedSeconds,
        uFrameDelta: context.deltaSeconds,
        uFrame: context.frameIndex,
    };

    if (context.view) {
        environment['uViewCenter'] = [context.view.center.x, context.view.center.y];
        environment['uViewZoom'] = context.view.zoom;
    }

    if (context.pointer) {
        environment['uPointerPosition'] = [context.pointer.position.x, context.pointer.position.y];
        environment['uPointerPreviousPosition'] = [
            context.pointer.previousPosition.x,
            context.pointer.previousPosition.y,
        ];
        environment['uPointerPressed'] = context.pointer.pressed ? 1 : 0;
        environment['uPointerPresent'] = context.pointer.present ? 1 : 0;
    }

    return environment;
}

/**
 * Owns a mounted canvas runtime: WebGL pipeline execution, frame scheduling, input wiring, and
 * controller invalidation subscriptions.
 */
export class Engine {
    readonly canvas: HTMLCanvasElement;

    private readonly inputManager: InputManager;
    private readonly runtime: PipelineRuntime;
    private readonly scheduler: FrameScheduler;
    private readonly view: View | null;
    private readonly pointer: Pointer | null;
    private readonly frameUniforms?: (
        context: FrameContext,
    ) => Record<string, UniformValue> | undefined;

    private readonly frameListeners = new ListenerRegistry<(frame: FrameInfo) => void>();
    private readonly unsubscribes: (() => void)[] = [];
    private readonly onError?: (fault: GlazeFault) => void;
    private readonly onContextLost?: () => void;
    private readonly onContextRestored?: () => void;
    private disposed = false;
    private faulted = false;
    private contextLost = false;
    /** Scheduler state captured at loss time, before the stop; restoration resumes it (C6). */
    private runningAtLoss = false;
    /** A failed rebuild waits for explicit recovery (`start()`/`invalidate()`) to retry (I3). */
    private restoreFailed = false;
    private reportingFault = false;
    /**
     * Canvas-owned active contact, shared by the drawing stroke and pan (#27). This field is the
     * single source of truth for which contact is active; `owner` identifies the behavior that
     * opened it (the drawing token below, or a per-binding pan token).
     */
    private activePointer: { readonly id: number; readonly owner: object } | null = null;
    private readonly drawingPointerOwner = {};
    private lastRect: RectSnapshot | null = null;
    private devicePixelRatioQuery: MediaQueryList | null = null;
    private geometryCheckHandle: number | null = null;

    constructor(options: EngineOptions) {
        const {
            canvas,
            pipeline,
            uniforms,
            clock,
            view,
            pointer,
            frameUniforms,
            onError,
            onContextLost,
            onContextRestored,
        } = options;

        this.canvas = canvas;
        this.view = view;
        this.pointer = pointer;
        this.frameUniforms = frameUniforms;
        this.onError = onError;
        this.onContextLost = onContextLost;
        this.onContextRestored = onContextRestored;

        let phase: GlazeFaultPhase = 'construction';
        let inputManager: InputManager | null = null;
        let runtime: PipelineRuntime | null = null;
        let scheduler: FrameScheduler | null = null;
        const cleanups: (() => void)[] = [];

        try {
            syncCanvasDrawingBuffer(canvas);

            const gl = canvas.getContext('webgl2');

            if (!gl) {
                throw new Error('Unable to initialize a WebGL2 context.');
            }

            inputManager = new InputManager(canvas);
            this.inputManager = inputManager;
            cleanups.push(() => inputManager?.dispose());
            runtime = new PipelineRuntime({
                gl,
                description: pipeline,
                uniforms,
                onInvalidate: () => this.requestInvalidate(),
            });
            this.runtime = runtime;
            cleanups.push(() => runtime?.dispose());

            scheduler = new FrameScheduler({
                clock,
                onFrame: (frame) => this.renderFrame(frame),
                // Scheduling faults (non-finite RAF timestamps) enter the same frame-fault
                // episode as render failures (#19/#23).
                onFault: (fault) => this.enterFault(fault.phase, fault, true),
            });
            this.scheduler = scheduler;
            cleanups.push(() => scheduler?.dispose());

            phase = 'setup';
            canvas.addEventListener('webglcontextlost', this.handleContextLost);
            cleanups.push(() =>
                canvas.removeEventListener('webglcontextlost', this.handleContextLost),
            );
            canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
            cleanups.push(() =>
                canvas.removeEventListener('webglcontextrestored', this.handleContextRestored),
            );
            this.lastRect = rectSnapshotOf(canvas.getBoundingClientRect());
            this.observeCanvasGeometry();
            cleanups.push(() => this.stopObservingCanvasGeometry());
            this.bindControllers();
        } catch (error) {
            const cleanupErrors: Error[] = [];

            for (const unsubscribe of this.unsubscribes) {
                try {
                    unsubscribe();
                } catch (cleanupError) {
                    cleanupErrors.push(toError(cleanupError));
                }
            }

            this.unsubscribes.length = 0;

            for (const cleanup of cleanups.toReversed()) {
                try {
                    cleanup();
                } catch (cleanupError) {
                    cleanupErrors.push(toError(cleanupError));
                }
            }

            if (cleanupErrors.length > 0) {
                throw new GlazeFault(phase, error, cleanupErrors);
            }

            throw error instanceof GlazeFault ? error : new GlazeFault(phase, error);
        }
    }

    private enterContextLost(): void {
        if (this.disposed || this.contextLost) {
            return;
        }

        this.contextLost = true;
        // Captured before the stop: restoration must resume exactly this state (C6).
        this.runningAtLoss = this.scheduler.isRunning;
        this.scheduler.stop();
        this.endActivePointerStroke();
        this.onContextLost?.();
    }

    private readonly handleContextLost = (event: Event): void => {
        event.preventDefault();
        this.enterContextLost();
    };

    /** True while the context is lost and the scheduler is paused; the only loss observability. */
    get isContextLost(): boolean {
        return this.contextLost;
    }

    /**
     * The Engine owns restoration (I2): rebuild the runtime in place and resume the pre-loss
     * scheduling state — continuous presentation when the scheduler was running at loss,
     * render-on-demand when paused — never an unconditional `start()` (C6). A failed rebuild is the
     * only `'context-loss'` fault (I3); it retries on explicit recovery only.
     */
    private readonly handleContextRestored = (): void => {
        if (this.disposed || !this.contextLost) {
            return;
        }

        this.contextLost = false;
        this.attemptRestore();
    };

    /**
     * Rebuilds the runtime after a restore and resumes the pre-loss scheduling state. Returns
     * `false` when the rebuild failed: the fault is reported (`'context-loss'`) and the retry waits
     * for the next explicit recovery call.
     */
    private attemptRestore(): boolean {
        try {
            this.runtime.rebuild();
        } catch (error) {
            this.restoreFailed = true;
            this.enterFault('context-loss', error);

            return false;
        }

        this.restoreFailed = false;

        if (this.runningAtLoss) {
            this.scheduler.start();
        }

        // A paused scheduler stays stopped; the rebuild marked the pipeline dirty (Reseed), and the
        // reseeded frame renders on the next explicit start/invalidate — render-on-demand (C6).
        this.onContextRestored?.();

        return true;
    }

    start(): void {
        if (this.disposed) {
            return;
        }

        if (this.restoreFailed) {
            // Explicit consumer recovery retries a failed restoration (I3). The context is no
            // longer lost, so the rebuild runs against the restored context.
            this.attemptRestore();

            return;
        }

        if (this.contextLost) {
            return;
        }

        if (this.faulted) {
            this.faulted = false;
            this.scheduler.start();

            return;
        }

        this.scheduler.start();
    }

    resize(): void {
        if (this.disposed || this.faulted || this.contextLost) {
            return;
        }

        // A lost context exposes a 0x0 buffer before its event arrives; pause instead of faulting resize.
        if (this.canvas.getContext('webgl2')?.isContextLost()) {
            this.enterContextLost();

            return;
        }

        try {
            const rect = rectSnapshotOf(this.canvas.getBoundingClientRect());
            const rectChanged = !sameRect(this.lastRect, rect);

            this.lastRect = rect;
            const bufferChanged = syncCanvasDrawingBuffer(this.canvas);
            const resourcesChanged = this.runtime.resizeCanvasMatchedResources();

            // A geometry change also reprojects the stored client-coordinate pointer history,
            // so it invalidates even when the drawing-buffer size is unchanged.
            if (rectChanged || bufferChanged || resourcesChanged) {
                this.scheduler.invalidate();
            }
        } catch (error) {
            this.enterFault('resize', error);
        }
    }

    /** Coalesces bursts of scroll/resize events into one geometry re-read per frame. */
    private readonly handleObservedGeometryChange = (): void => {
        if (this.disposed || this.geometryCheckHandle !== null) {
            return;
        }

        if (typeof globalThis.requestAnimationFrame !== 'function') {
            this.resize();

            return;
        }

        this.geometryCheckHandle = globalThis.requestAnimationFrame(() => {
            this.geometryCheckHandle = null;
            this.resize();
        });
    };

    private readonly handleDevicePixelRatioChange = (): void => {
        const query = this.devicePixelRatioQuery;

        this.devicePixelRatioQuery = null;

        if (query) {
            query.removeEventListener('change', this.handleDevicePixelRatioChange);
        }

        this.resize();

        if (!this.disposed) {
            this.watchDevicePixelRatio();
        }
    };

    /** Engine-owned observation of scroll/layout movement and DPR changes (#27). */
    private observeCanvasGeometry(): void {
        globalThis.addEventListener('scroll', this.handleObservedGeometryChange, {
            passive: true,
            capture: true,
        });
        globalThis.addEventListener('resize', this.handleObservedGeometryChange);
        this.watchDevicePixelRatio();
    }

    private stopObservingCanvasGeometry(): void {
        globalThis.removeEventListener('scroll', this.handleObservedGeometryChange, {
            capture: true,
        });
        globalThis.removeEventListener('resize', this.handleObservedGeometryChange);

        if (this.geometryCheckHandle !== null) {
            globalThis.cancelAnimationFrame?.(this.geometryCheckHandle);
            this.geometryCheckHandle = null;
        }

        const query = this.devicePixelRatioQuery;

        this.devicePixelRatioQuery = null;

        if (query) {
            query.removeEventListener('change', this.handleDevicePixelRatioChange);
        }
    }

    private watchDevicePixelRatio(): void {
        if (typeof globalThis.matchMedia !== 'function') {
            return;
        }

        const query = globalThis.matchMedia(
            `(resolution: ${globalThis.devicePixelRatio || 1}dppx)`,
        );

        this.devicePixelRatioQuery = query;
        query.addEventListener('change', this.handleDevicePixelRatioChange);
    }

    private ownsActivePointer(owner: object, pointerId: number): boolean {
        return this.activePointer?.owner === owner && this.activePointer.id === pointerId;
    }

    private releaseCaptureIfHeld(pointerId: number): void {
        if (this.canvas.hasPointerCapture(pointerId)) {
            this.canvas.releasePointerCapture(pointerId);
        }
    }

    /** Releases only state created by this canvas's listeners: the active contact and capture. */
    private endActivePointerStroke(): void {
        const active = this.activePointer;

        this.activePointer = null;

        if (active) {
            this.releaseCaptureIfHeld(active.id);
        }

        this.pointer?.release();
    }

    invalidate(): void {
        if (this.disposed) {
            return;
        }

        if (this.restoreFailed) {
            // Explicit consumer recovery retries a failed restoration (I3).
            this.attemptRestore();

            return;
        }

        if (this.contextLost) {
            return;
        }

        if (this.faulted) {
            // Only explicit consumer invalidate()/start() recovers a fault (#23).
            this.faulted = false;
            this.scheduler.start();

            return;
        }

        this.scheduler.invalidate();
    }

    /** Internal invalidation path: never recovers a faulted Engine. */
    private requestInvalidate(): void {
        if (this.disposed || this.faulted || this.contextLost) {
            return;
        }

        this.scheduler.invalidate();
    }

    /**
     * Enters a fault episode: stops scheduling, then reports exactly once through the latest
     * `onError`. Without a handler — or when the handler itself throws — the fault (or the handler
     * error) propagates to the caller without recursive handler invocation.
     */
    private enterFault(phase: GlazeFaultPhase, cause: unknown, propagateContained = false): void {
        const alreadyFaulted = this.faulted;

        this.faulted = true;
        this.scheduler.stop();
        const fault =
            cause instanceof GlazeFault
                ? cause
                : new GlazeFault(phase, cause, flattenErrors(cause).slice(1));

        if (alreadyFaulted || this.reportingFault) {
            return;
        }

        if (!this.onError) {
            throw fault;
        }

        this.reportingFault = true;

        try {
            this.onError(fault);
        } finally {
            this.reportingFault = false;
        }

        fault.markContained();

        if (propagateContained) {
            // Frame faults rethrow so the scheduler can withhold frameIndex advancement;
            // the scheduler swallows contained faults.
            throw fault;
        }
    }

    /** Rearm initialization passes without resetting controllers or presentation history. */
    resetPipeline(): void {
        if (this.disposed || this.contextLost) {
            return;
        }

        this.runtime.reset();
    }

    readonly subscribeFrame = (listener: (frame: FrameInfo) => void): (() => void) => {
        if (this.disposed) {
            return () => {};
        }

        return this.frameListeners.subscribe(listener);
    };

    /**
     * Writes a data resource at any time, including during a context loss (I4/C3): the runtime
     * retains the CPU copy and `rebuild()` uploads the last written data on restoration. GL writes
     * on a lost context are silent no-ops, so only the retained copy matters during the loss.
     */
    uploadResource(id: string, data: Float32Array, width: number, height: number): void {
        if (this.disposed) {
            return;
        }

        this.runtime.uploadResource(id, data, width, height);
    }

    bindViewControls(options: ViewControlsOptions = {}): () => void {
        if (this.disposed) {
            return () => {};
        }

        const view = this.view;

        if (!view) {
            throw new Error('Cannot bind view controls on an Engine without a View.');
        }

        const {
            enablePan = true,
            enableZoom = true,
            panButton = DEFAULT_PAN_BUTTON,
            zoomFactor = DEFAULT_ZOOM_FACTOR,
        } = options;

        assertZoomFactor(zoomFactor);
        assertPanButton(panButton, this.pointer !== null);

        if (!enablePan && !enableZoom) {
            return () => {};
        }

        const unsubscribes: (() => void)[] = [];
        const panPointerOwner = {};

        if (enableZoom) {
            unsubscribes.push(
                this.inputManager.subscribeWheel((event) => {
                    // One sign-based step per nonzero event, ignoring magnitude and deltaMode:
                    // the intended wheel feel (#27). The subscription stays non-passive.
                    if (event.deltaY === 0) {
                        return;
                    }

                    event.preventDefault();

                    const scenePoint = clientToScenePoint(
                        event.clientX,
                        event.clientY,
                        this.canvas.getBoundingClientRect(),
                    );
                    const factor = event.deltaY < 0 ? zoomFactor : 1 / zoomFactor;

                    view.zoomAt(factor, scenePoint);
                }),
            );
        }

        if (enablePan) {
            let lastClientX = 0;
            let lastClientY = 0;

            unsubscribes.push(
                this.inputManager.subscribePointerDown((event) => {
                    if (
                        event.button !== panButton ||
                        !event.isPrimary ||
                        this.activePointer !== null
                    ) {
                        return;
                    }

                    event.preventDefault();
                    this.activePointer = { id: event.pointerId, owner: panPointerOwner };
                    lastClientX = event.clientX;
                    lastClientY = event.clientY;
                    this.canvas.setPointerCapture(event.pointerId);
                }),
                this.inputManager.subscribePointerMove((event) => {
                    if (!this.ownsActivePointer(panPointerOwner, event.pointerId)) {
                        return;
                    }

                    const sceneDelta = clientDeltaToSceneDelta(
                        event.clientX - lastClientX,
                        event.clientY - lastClientY,
                        this.canvas.getBoundingClientRect(),
                    );

                    lastClientX = event.clientX;
                    lastClientY = event.clientY;

                    if (!sceneDelta) {
                        return;
                    }

                    view.panBy(-sceneDelta.x, -sceneDelta.y);
                }),
                this.inputManager.subscribePointerUp((event) => {
                    // Every terminal event ends the pan, with no gate on the button value.
                    if (!this.ownsActivePointer(panPointerOwner, event.pointerId)) {
                        return;
                    }

                    this.activePointer = null;

                    if (event.type !== 'lostpointercapture') {
                        this.releaseCaptureIfHeld(event.pointerId);
                    }
                }),
            );
        }

        const unbind = (): void => {
            for (const unsubscribe of unsubscribes) {
                unsubscribe();
            }

            if (!this.disposed) {
                const registrationIndex = this.unsubscribes.indexOf(unbind);

                if (registrationIndex !== -1) {
                    this.unsubscribes.splice(registrationIndex, 1);
                }
            }

            if (this.activePointer?.owner === panPointerOwner) {
                const pointerId = this.activePointer.id;

                this.activePointer = null;
                this.releaseCaptureIfHeld(pointerId);
            }
        };

        this.unsubscribes.push(unbind);

        return unbind;
    }

    dispose(): void {
        if (this.disposed) {
            return;
        }

        this.disposed = true;

        const errors: Error[] = [];

        const attempt = (step: () => void): void => {
            try {
                step();
            } catch (error) {
                errors.push(toError(error));
            }
        };

        for (const unsubscribe of this.unsubscribes) {
            attempt(unsubscribe);
        }

        this.unsubscribes.length = 0;
        // End canvas-owned interaction state without disposing the externally owned Pointer:
        // position, history, and presence remain the controller owner's state.
        attempt(() => this.endActivePointerStroke());
        attempt(() => this.stopObservingCanvasGeometry());
        attempt(() => this.canvas.removeEventListener('webglcontextlost', this.handleContextLost));
        attempt(() =>
            this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored),
        );
        this.frameListeners.clear();
        attempt(() => this.inputManager.dispose());
        attempt(() => this.scheduler.dispose());
        attempt(() => this.runtime.dispose());

        if (errors.length > 0) {
            throw new AggregateError(errors, 'Engine disposal failed.');
        }
    }

    private bindControllers(): void {
        if (this.view) {
            this.unsubscribes.push(
                this.view.subscribe(() => {
                    this.requestInvalidate();
                }),
            );
        }

        if (this.pointer) {
            const pointer = this.pointer;

            this.unsubscribes.push(
                pointer.subscribe(() => {
                    this.requestInvalidate();
                }),
                this.inputManager.subscribePointerDown((event) => {
                    if (!event.isPrimary || event.button !== 0 || this.activePointer !== null) {
                        return;
                    }

                    this.activePointer = { id: event.pointerId, owner: this.drawingPointerOwner };
                    pointer.press(clientPointOf(event));
                    this.canvas.setPointerCapture(event.pointerId);
                }),
                this.inputManager.subscribePointerMove((event) => {
                    if (this.activePointer) {
                        if (event.pointerId === this.activePointer.id) {
                            pointer.move(clientPointOf(event));
                        }

                        return;
                    }

                    if (event.isPrimary) {
                        pointer.move(clientPointOf(event));
                    }
                }),
                this.inputManager.subscribePointerUp((event) => {
                    // Every terminal event ends the stroke, with no gate on the button value.
                    const active = this.activePointer;

                    if (active?.owner === this.drawingPointerOwner) {
                        if (event.pointerId !== active.id) {
                            return;
                        }

                        this.activePointer = null;
                        pointer.release();

                        if (event.type === 'pointerleave') {
                            pointer.leave();
                        }

                        if (event.type !== 'lostpointercapture') {
                            this.releaseCaptureIfHeld(event.pointerId);
                        }

                        return;
                    }

                    if (event.type === 'pointerleave' && event.isPrimary && active === null) {
                        pointer.leave();
                    }
                }),
            );
        }
    }

    private renderFrame(frame: FrameInfo): void {
        try {
            const context = this.buildFrameContext(frame);
            const frameValues = this.frameUniforms?.(context) ?? {};
            const environment = {
                ...createFrameEnvironment(context),
                ...frameValues,
            };

            this.runtime.render(frame.ticksDue, environment, Object.keys(frameValues));
            // Pointer history advances only after successful pipeline rendering (#23).
            this.pointer?.endFrame();

            const listenerErrors = this.frameListeners.notifyCollect(frame);

            if (listenerErrors.length > 0) {
                throw new AggregateError(listenerErrors, 'Frame listener notification failed.');
            }
        } catch (error) {
            this.enterFault('frame', error, true);
        }
    }

    private buildFrameContext(frame: FrameInfo): FrameContext {
        const view = this.view
            ? Object.freeze({
                  center: Object.freeze({ x: this.view.center.x, y: this.view.center.y }),
                  zoom: this.view.zoom,
              })
            : null;
        const pointer = this.pointer ? this.snapshotPointer(this.pointer) : null;

        return Object.freeze({
            ...frame,
            width: this.canvas.width,
            height: this.canvas.height,
            view,
            pointer,
        });
    }

    private snapshotPointer(pointer: Pointer): FrameContext['pointer'] {
        const present = pointer.present;
        const rect = this.canvas.getBoundingClientRect();
        const toScene = (client: Point2D): Point2D =>
            present ? clientToScenePoint(client.x, client.y, rect) : { x: 0, y: 0 };

        return Object.freeze({
            position: Object.freeze(toScene(pointer.position)),
            previousPosition: Object.freeze(toScene(pointer.previousPosition)),
            pressed: pointer.pressed,
            present,
        });
    }
}
