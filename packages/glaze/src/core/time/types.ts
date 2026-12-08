import type { Clock } from './Clock.ts';

export interface ClockOptions {
    tickIntervalSeconds?: number;
    speed?: number;
    paused?: boolean;
}

export interface ClockStep {
    ticksDue: number;
    elapsedSeconds: number;
    tickCount: number;
}

export interface FrameInfo {
    timestampMilliseconds: number;
    deltaSeconds: number;
    elapsedSeconds: number;
    ticksDue: number;
    frameIndex: number;
}

export interface FrameSchedulerOptions {
    /** `undefined` crée une Clock par défaut ; `null` fige le temps : aucun tick n'est dû. */
    clock?: Clock | null;
    onFrame: (frame: FrameInfo) => void;
    requestFrame?: (callback: FrameRequestCallback) => number;
    cancelFrame?: (handle: number) => void;
}
