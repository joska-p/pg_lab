import { GlazeFault } from '../errors.ts';
import { Clock } from './Clock.ts';
import type { ClockStep } from './Clock.ts';
import type { FrameInfo, FrameSchedulerOptions } from './types.ts';

/** Frozen time when the clock is disabled (`null`): no tick, no elapsed time. */
const FROZEN_CLOCK_STEP: ClockStep = { ticksDue: 0, elapsedSeconds: 0, tickCount: 0 };

/**
 * Decides when to produce a frame. Rests on an animation scheduler (requestAnimationFrame by
 * default) without knowing anything about the GPU.
 *
 * The presentation cadence is independent of the tick rate: while the clock runs, a frame is
 * produced on every animation frame. Ticks only determine how many times `tick`-cadence passes run
 * in that frame. A slow clock therefore no longer drops the frame rate.
 */
export class FrameScheduler {
    readonly clock: Clock | null;
    private readonly onFrame: (frame: FrameInfo) => void;
    private readonly onFault: FrameSchedulerOptions['onFault'];
    private readonly requestFrame: (callback: FrameRequestCallback) => number;
    private readonly cancelFrame: (handle: number) => void;
    private animationFrameHandle: number | null = null;
    private running = false;
    private disposed = false;
    private dirty = true;
    private frameIndex = 0;
    private lastRenderTimestampMilliseconds: number | null = null;
    private unsubscribeClock: (() => void) | null = null;

    constructor(options: FrameSchedulerOptions) {
        // `undefined` creates the default clock; `null` disables it explicitly (frozen time).
        this.clock = options.clock === undefined ? new Clock() : options.clock;
        this.onFrame = options.onFrame;
        this.onFault = options.onFault;
        this.requestFrame =
            options.requestFrame ?? ((callback) => globalThis.requestAnimationFrame(callback));
        this.cancelFrame =
            options.cancelFrame ?? ((handle) => globalThis.cancelAnimationFrame(handle));

        this.unsubscribeClock =
            this.clock?.subscribe(() => {
                if (this.shouldKeepPolling()) {
                    this.scheduleNextFrame();
                }
            }) ?? null;
    }

    get isRunning(): boolean {
        return this.running;
    }

    /** Signals that a frame must be produced on the next opportunity. */
    invalidate(): void {
        this.dirty = true;
        this.scheduleNextFrame();
    }

    start(): void {
        if (this.running || this.disposed) {
            return;
        }

        this.running = true;
        this.dirty = true;
        this.scheduleNextFrame();
    }

    stop(): void {
        this.running = false;

        if (this.animationFrameHandle !== null) {
            this.cancelFrame(this.animationFrameHandle);
            this.animationFrameHandle = null;
        }
    }

    dispose(): void {
        if (this.disposed) {
            return;
        }

        this.disposed = true;
        this.stop();
        this.unsubscribeClock?.();
        this.unsubscribeClock = null;
    }

    private shouldKeepPolling(): boolean {
        return (
            this.dirty || (this.clock?.isRunning ?? false) || (this.clock?.hasPendingSteps ?? false)
        );
    }

    private scheduleNextFrame(): void {
        if (this.disposed || !this.running || this.animationFrameHandle !== null) {
            return;
        }

        this.animationFrameHandle = this.requestFrame(this.handleAnimationFrame);
    }

    private readonly handleAnimationFrame = (timestampMilliseconds: number): void => {
        this.animationFrameHandle = null;

        if (!Number.isFinite(timestampMilliseconds)) {
            this.reportSchedulingFault(
                new RangeError('Frame timestamps must be finite milliseconds.'),
            );

            return;
        }

        // A backwards timestamp is ignored before any mutation: no Clock advancement,
        // no rendered frame, and the render-delta origin does not move (#19).
        if (
            this.lastRenderTimestampMilliseconds !== null &&
            timestampMilliseconds < this.lastRenderTimestampMilliseconds
        ) {
            if (this.shouldKeepPolling()) {
                this.scheduleNextFrame();
            }

            return;
        }

        // The finite and backwards pre-checks above cover every timestamp fault the
        // Clock can reject, so advancement here cannot fail on the timestamp.
        const clockStep = this.clock?.advance(timestampMilliseconds) ?? FROZEN_CLOCK_STEP;

        // The presentation cadence is independent of the tick rate: while the clock runs, we render
        // on every animation frame. When the clock is frozen, we render only on invalidation or when
        // manual ticks are due (step-by-step).
        const timeIsRunning = this.clock?.isRunning ?? false;
        const shouldRender = this.dirty || clockStep.ticksDue > 0 || timeIsRunning;

        if (shouldRender) {
            this.renderFrame(timestampMilliseconds, clockStep.elapsedSeconds, clockStep.ticksDue);
        }

        if (this.shouldKeepPolling()) {
            this.scheduleNextFrame();
        }
    };

    /**
     * Routes a pre-delivery scheduling failure as a `frame` fault. With an `onFault` handler the
     * fault is absorbed (the handler may rethrow it once contained, mirroring frame faults) and no
     * frame is delivered; without one it propagates out of the RAF callback.
     */
    private reportSchedulingFault(cause: unknown): void {
        const fault = new GlazeFault('frame', cause);

        if (this.onFault === undefined) {
            throw fault;
        }

        try {
            this.onFault(fault);
        } catch (error) {
            if (error instanceof GlazeFault && error.contained) {
                return;
            }

            throw error;
        }
    }

    private renderFrame(
        timestampMilliseconds: number,
        elapsedSeconds: number,
        ticksDue: number,
    ): void {
        const deltaSeconds = this.computeRenderDeltaSeconds(timestampMilliseconds);

        // Reset before onFrame to keep any invalidation triggered during rendering.
        this.dirty = false;

        try {
            this.onFrame(
                Object.freeze({
                    timestampMilliseconds,
                    deltaSeconds,
                    elapsedSeconds,
                    ticksDue,
                    frameIndex: this.frameIndex,
                }),
            );
        } catch (error) {
            // A contained fault was already reported by its owner: swallow it here so it does
            // not escape the animation-frame callback, but do not advance frameIndex.
            if (error instanceof GlazeFault && error.contained) {
                return;
            }

            throw error;
        }

        this.frameIndex += 1;
    }

    private computeRenderDeltaSeconds(timestampMilliseconds: number): number {
        if (this.lastRenderTimestampMilliseconds === null) {
            this.lastRenderTimestampMilliseconds = timestampMilliseconds;

            return 0;
        }

        // Backwards timestamps never reach rendering, so this delta is never negative.
        const deltaMilliseconds = timestampMilliseconds - this.lastRenderTimestampMilliseconds;

        this.lastRenderTimestampMilliseconds = timestampMilliseconds;

        return deltaMilliseconds / 1000;
    }
}
