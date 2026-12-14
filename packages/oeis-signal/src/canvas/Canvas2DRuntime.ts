import type { Canvas2DTarget } from '../viz/types';
import { applyCanvasSize, measureCanvas } from './canvasSize';
import type { CanvasSize } from './canvasSize';

type FrameCallback = (runtime: Canvas2DRuntime) => void;

export interface Canvas2DRuntimeOptions {
    /** Pixel ratio override. When omitted, `window.devicePixelRatio` is read each frame. */
    dpr?: number;
    /** Frame scheduler. Defaults to `requestAnimationFrame`. */
    schedule?: (callback: (time: number) => void) => () => void;
}

const defaultSchedule = (callback: (time: number) => void): (() => void) => {
    const rafId = requestAnimationFrame(callback);

    return () => {
        cancelAnimationFrame(rafId);
    };
};

/**
 * Canvas2DRuntime owns a Canvas2D context, the frame loop, resize, and the device-pixel transform.
 *
 * Size contract: `width`/`height` are CSS pixels (layout and drawing space), while
 * `deviceWidth`/`deviceHeight` are physical pixels (the canvas backing store). Drawing code works
 * in CSS pixels: after every resize the context is reset to `setTransform(dpr, 0, 0, dpr, 0, 0)`
 * before subscribers run.
 *
 * The runtime never clears the canvas: clearing is the application's render policy.
 */
export class Canvas2DRuntime implements Canvas2DTarget {
    readonly canvas: HTMLCanvasElement;
    readonly ctx: CanvasRenderingContext2D;

    readonly #dprOverride: number | undefined;
    readonly #schedule: (callback: (time: number) => void) => () => void;
    readonly #subscribers = new Set<FrameCallback>();

    #size: CanvasSize = { width: 0, height: 0, deviceWidth: 0, deviceHeight: 0, dpr: 1 };
    #cancelScheduled: (() => void) | null = null;
    #running = false;
    #destroyed = false;

    constructor(canvas: HTMLCanvasElement, options: Canvas2DRuntimeOptions = {}) {
        const ctx = canvas.getContext('2d');

        if (!ctx) {
            throw new Error('Canvas2DRuntime: Canvas2D is not supported in this environment.');
        }

        this.canvas = canvas;
        this.ctx = ctx;
        this.#dprOverride = options.dpr;
        this.#schedule = options.schedule ?? defaultSchedule;

        // Measure right away so drawing outside the frame loop still works.
        this.#resize();
    }

    /** Canvas width in CSS pixels. */
    get width(): number {
        return this.#size.width;
    }

    /** Canvas height in CSS pixels. */
    get height(): number {
        return this.#size.height;
    }

    /** Canvas width in physical pixels (the backing store size). */
    get deviceWidth(): number {
        return this.#size.deviceWidth;
    }

    /** Canvas height in physical pixels (the backing store size). */
    get deviceHeight(): number {
        return this.#size.deviceHeight;
    }

    /** Device pixel ratio used for the last resize. */
    get dpr(): number {
        return this.#size.dpr;
    }

    /**
     * Subscribes to the frame loop. Returns an unsubscribe function. The loop starts on the first
     * subscriber and stops on the last. The callback receives this runtime on each frame.
     */
    onFrame(callback: FrameCallback): () => void {
        if (this.#destroyed) {
            return () => {};
        }

        this.#subscribers.add(callback);

        if (!this.#running) {
            this.#running = true;
            this.#cancelScheduled = this.#schedule(this.#tick);
        }

        return () => {
            this.#subscribers.delete(callback);

            if (this.#subscribers.size === 0) {
                this.#stop();
            }
        };
    }

    /**
     * Clears the whole canvas, or fills it with `color`. The current transform is preserved and
     * `globalAlpha` / `globalCompositeOperation` are neutralised for the operation only, so a clear
     * never inherits the drawing state of the frame before.
     */
    clear(color?: string): void {
        if (this.#destroyed) {
            return;
        }

        const { ctx, deviceWidth, deviceHeight } = this;

        if (deviceWidth === 0 || deviceHeight === 0) {
            return;
        }

        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';

        if (color === undefined) {
            ctx.clearRect(0, 0, deviceWidth, deviceHeight);
        } else {
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, deviceWidth, deviceHeight);
        }

        ctx.restore();
    }

    destroy(): void {
        if (this.#destroyed) {
            return;
        }

        this.#destroyed = true;
        this.#stop();
        this.#subscribers.clear();
    }

    readonly #tick = (): void => {
        if (!this.#running) {
            return;
        }

        // Schedule-before-dispatch: a throwing subscriber can never kill the animation chain.
        this.#cancelScheduled = this.#schedule(this.#tick);

        this.#resize();

        for (const callback of new Set(this.#subscribers)) {
            callback(this);
        }
    };

    #resize(): void {
        const size = measureCanvas(this.canvas, this.#dprOverride);

        this.#size = size;
        applyCanvasSize(this.canvas, size);

        // Changing the canvas pixel size clears its drawing settings, so reapply the pixel-ratio
        // transform every frame — not just when the size changes.
        this.ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    }

    #stop(): void {
        this.#running = false;
        this.#cancelScheduled?.();
        this.#cancelScheduled = null;
    }
}
