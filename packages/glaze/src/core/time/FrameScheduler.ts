import { GlazeFault } from '../errors.ts';
import { Clock } from './Clock.ts';
import type { ClockStep } from './Clock.ts';
import type { FrameInfo, FrameSchedulerOptions } from './types.ts';

/** Temps figé quand la clock est désactivée (`null`) : aucun tick, pas de temps écoulé. */
const FROZEN_CLOCK_STEP: ClockStep = { ticksDue: 0, elapsedSeconds: 0, tickCount: 0 };

/**
 * Décide quand produire une frame. S'appuie sur un planificateur d'animation (requestAnimationFrame
 * par défaut) sans connaître le GPU.
 *
 * La cadence de présentation est indépendante du taux de tick : tant que la clock tourne, une frame
 * est produite à chaque animation frame. Les ticks déterminent seulement combien de fois les passes
 * de cadence `tick` s'exécutent dans cette frame. Une clock lente ne fait donc plus chuter le frame
 * rate.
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
        // `undefined` crée la clock par défaut ; `null` la désactive explicitement (temps figé).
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

    /** Signale qu'une frame doit être produite au prochain passage. */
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

        let clockStep: ClockStep;
        try {
            clockStep = this.clock?.advance(timestampMilliseconds) ?? FROZEN_CLOCK_STEP;
        } catch (error) {
            this.reportSchedulingFault(error);
            return;
        }

        // La cadence de présentation est indépendante du taux de tick : tant que la clock tourne, on
        // rend à chaque animation frame. Si la clock est figée, on rend seulement sur invalidation ou
        // quand des ticks manuels sont dus (pas à pas).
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
        const fault =
            cause instanceof GlazeFault && cause.phase === 'frame'
                ? cause
                : new GlazeFault('frame', cause);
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

        // Remis à zéro avant onFrame pour conserver une éventuelle invalidation déclenchée pendant le rendu.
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
