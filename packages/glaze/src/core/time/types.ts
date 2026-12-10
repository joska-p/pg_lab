import type { Clock } from './Clock.ts';

export type { ClockStep } from './Clock.ts';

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
