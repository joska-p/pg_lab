import { InputManager } from '../input/InputManager.ts';
import { PipelineRuntime } from '../pipeline/PipelineRuntime.ts';
import type { PipelineDescription, UniformValue } from '../pipeline/types.ts';
import type { Uniforms } from '../pipeline/Uniforms.ts';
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
    private readonly frameListeners = new Set<(frame: FrameInfo) => void>();
    private readonly unsubscribes: (() => void)[] = [];
    private disposed = false;

    constructor(options: EngineOptions) {
        const { canvas, pipeline, uniforms, clock, view, pointer, frameUniforms } = options;

        syncCanvasDrawingBuffer(canvas);

        const gl = canvas.getContext('webgl2');
        if (!gl) {
            throw new Error('Unable to initialize a WebGL2 context.');
        }

        this.canvas = canvas;
        this.view = view;
        this.pointer = pointer;
        this.frameUniforms = frameUniforms;
        this.inputManager = new InputManager(canvas);

        let runtime: PipelineRuntime | null = null;
        try {
            runtime = new PipelineRuntime({
                gl,
                description: pipeline,
                uniforms,
                onInvalidate: () => this.scheduler.invalidate(),
            });
            this.runtime = runtime;

            this.scheduler = new FrameScheduler({
                clock,
                onFrame: (frame) => this.renderFrame(frame),
            });
        } catch (error) {
            runtime?.dispose();
            this.inputManager.dispose();
            throw error;
        }

        this.bindControllers();
    }

    start(): void {
        if (this.disposed) {
            return;
        }
        this.scheduler.start();
    }

    resize(): void {
        if (this.disposed) {
            return;
        }
        if (syncCanvasDrawingBuffer(this.canvas)) {
            this.scheduler.invalidate();
        }
    }

    invalidate(): void {
        if (this.disposed) {
            return;
        }
        this.scheduler.invalidate();
    }

    reset(): void {
        if (this.disposed) {
            return;
        }
        this.runtime.reset();
    }

    readonly subscribeFrame = (listener: (frame: FrameInfo) => void): (() => void) => {
        this.frameListeners.add(listener);
        return () => {
            this.frameListeners.delete(listener);
        };
    };

    uploadResource(id: string, data: Float32Array, width: number, height: number): void {
        if (this.disposed) {
            return;
        }
        this.runtime.uploadResource(id, data, width, height);
    }

    bindViewControls(view: View, options: ViewControlsOptions = {}): () => void {
        if (this.disposed) {
            return () => {};
        }

        const {
            enablePan = true,
            enableZoom = true,
            panButton = DEFAULT_PAN_BUTTON,
            zoomFactor = DEFAULT_ZOOM_FACTOR,
        } = options;

        if (!enablePan && !enableZoom) {
            return () => {};
        }

        const unsubscribes: (() => void)[] = [];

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
            let activePointerId: number | null = null;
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

        return () => {
            for (const unsubscribe of unsubscribes) {
                unsubscribe();
            }
        };
    }

    dispose(): void {
        if (this.disposed) {
            return;
        }
        this.disposed = true;

        for (const unsubscribe of this.unsubscribes) {
            unsubscribe();
        }
        this.unsubscribes.length = 0;
        this.frameListeners.clear();

        this.inputManager.dispose();
        this.scheduler.dispose();
        this.runtime.dispose();
    }

    private bindControllers(): void {
        if (this.view) {
            this.unsubscribes.push(
                this.view.subscribe(() => {
                    this.scheduler.invalidate();
                }),
            );
        }

        if (this.pointer) {
            const pointer = this.pointer;
            this.unsubscribes.push(
                pointer.subscribe(() => {
                    this.scheduler.invalidate();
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
        const context = this.buildFrameContext(frame);
        const environment = {
            ...createFrameEnvironment(context),
            ...this.frameUniforms?.(context),
        };

        this.runtime.render(frame.ticksDue, environment);
        // Reset previousPosition only after the render pass reads the current frame stroke.
        this.pointer?.endFrame();

        for (const listener of this.frameListeners) {
            listener(frame);
        }
    }

    private buildFrameContext(frame: FrameInfo): FrameContext {
        return {
            ...frame,
            width: this.canvas.width,
            height: this.canvas.height,
            view: this.view
                ? { center: { x: this.view.center.x, y: this.view.center.y }, zoom: this.view.zoom }
                : null,
            pointer: this.pointer
                ? {
                      position: {
                          x: this.pointer.position.x,
                          y: this.pointer.position.y,
                      },
                      previousPosition: {
                          x: this.pointer.previousPosition.x,
                          y: this.pointer.previousPosition.y,
                      },
                      pressed: this.pointer.pressed,
                  }
                : null,
        };
    }
}
