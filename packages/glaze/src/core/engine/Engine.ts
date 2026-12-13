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
}

function readPointerPosition(canvas: HTMLCanvasElement, event: PointerEvent): Point2D {
    return clientToScenePoint(event.clientX, event.clientY, canvas.getBoundingClientRect());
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

function createFrameEnvironment(context: FrameContext): Record<string, UniformValue> {
    const environment: Record<string, UniformValue> = {
        uResolution: [context.width, context.height],
        uTime: context.elapsedSeconds,
        uFrameDelta: context.deltaSeconds,
        uFrame: context.frameIndex,
    };

    if (context.view) {
        environment.uViewCenter = [context.view.center.x, context.view.center.y];
        environment.uViewZoom = context.view.zoom;
    }

    if (context.pointer) {
        environment.uPointerPosition = [context.pointer.position.x, context.pointer.position.y];
        environment.uPointerPreviousPosition = [
            context.pointer.previousPosition.x,
            context.pointer.previousPosition.y,
        ];
        environment.uPointerPressed = context.pointer.pressed ? 1 : 0;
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
    private disposed = false;
    private faulted = false;
    private contextLost = false;
    private reportingFault = false;

    constructor(options: EngineOptions) {
        const { canvas, pipeline, uniforms, clock, view, pointer, frameUniforms, onError } =
            options;

        this.canvas = canvas;
        this.view = view;
        this.pointer = pointer;
        this.frameUniforms = frameUniforms;
        this.onError = onError;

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
            });
            this.scheduler = scheduler;
            cleanups.push(() => scheduler?.dispose());

            phase = 'setup';
            canvas.addEventListener('webglcontextlost', this.handleContextLost);
            cleanups.push(() =>
                canvas.removeEventListener('webglcontextlost', this.handleContextLost),
            );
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
            for (const cleanup of [...cleanups].reverse()) {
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

    private readonly handleContextLost = (event: Event): void => {
        event.preventDefault();
        if (this.disposed || this.contextLost) {
            return;
        }
        this.contextLost = true;
        this.enterFault('context-loss', new Error('WebGL context lost.'));
    };

    start(): void {
        if (this.disposed || this.contextLost) {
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
        try {
            if (syncCanvasDrawingBuffer(this.canvas)) {
                this.scheduler.invalidate();
            }
        } catch (error) {
            this.enterFault('resize', error);
        }
    }

    invalidate(): void {
        if (this.disposed || this.contextLost) {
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
        if (this.disposed) {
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
        let activePointerId: number | null = null;

        if (enableZoom) {
            unsubscribes.push(
                this.inputManager.subscribeWheel((event) => {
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
                    if (event.button !== panButton) {
                        return;
                    }
                    event.preventDefault();
                    activePointerId = event.pointerId;
                    lastClientX = event.clientX;
                    lastClientY = event.clientY;
                    this.canvas.setPointerCapture(event.pointerId);
                }),
                this.inputManager.subscribePointerMove((event) => {
                    if (event.pointerId !== activePointerId) {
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
                    if (event.pointerId !== activePointerId) {
                        return;
                    }
                    activePointerId = null;
                    if (this.canvas.hasPointerCapture(event.pointerId)) {
                        this.canvas.releasePointerCapture(event.pointerId);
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
                if (registrationIndex >= 0) {
                    this.unsubscribes.splice(registrationIndex, 1);
                }
            }
            const pointerId = activePointerId;
            activePointerId = null;
            if (pointerId !== null && this.canvas.hasPointerCapture(pointerId)) {
                this.canvas.releasePointerCapture(pointerId);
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
        // End canvas-owned interaction state without disposing the externally owned Pointer.
        attempt(() => this.pointer?.release());
        attempt(() => this.canvas.removeEventListener('webglcontextlost', this.handleContextLost));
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
                    if (event.button !== 0) {
                        return;
                    }
                    pointer.press(readPointerPosition(this.canvas, event));
                }),
                this.inputManager.subscribePointerMove((event) => {
                    pointer.move(readPointerPosition(this.canvas, event));
                }),
                this.inputManager.subscribePointerUp((event) => {
                    if (event.button !== 0) {
                        return;
                    }
                    pointer.release();
                }),
            );
        }
    }

    private renderFrame(frame: FrameInfo): void {
        try {
            const context = this.buildFrameContext(frame);
            const environment = {
                ...createFrameEnvironment(context),
                ...this.frameUniforms?.(context),
            };

            this.runtime.render(frame.ticksDue, environment);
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
        const pointer = this.pointer
            ? Object.freeze({
                  position: Object.freeze({
                      x: this.pointer.position.x,
                      y: this.pointer.position.y,
                  }),
                  previousPosition: Object.freeze({
                      x: this.pointer.previousPosition.x,
                      y: this.pointer.previousPosition.y,
                  }),
                  pressed: this.pointer.pressed,
              })
            : null;
        return Object.freeze({
            ...frame,
            width: this.canvas.width,
            height: this.canvas.height,
            view,
            pointer,
        });
    }
}
