import type { GlazeFault } from '../errors.ts';
import type { Clock } from './Clock.ts';

export interface FrameInfo {
    timestampMilliseconds: number;
    /**
     * Real, unscaled, unclamped seconds between rendered frames (#19, intentional): a hidden-tab or
     * idle gap is reported honestly and consumers that integrate motion own any step clamping. The
     * first rendered frame reports `0`.
     */
    deltaSeconds: number;
    elapsedSeconds: number;
    ticksDue: number;
    frameIndex: number;
}

export interface FrameSchedulerOptions {
    /** `undefined` crée une Clock par défaut ; `null` fige le temps : aucun tick n'est dû. */
    clock?: Clock | null;
    onFrame: (frame: FrameInfo) => void;
    /**
     * Receives scheduling failures detected before a frame can be delivered (a non-finite RAF
     * timestamp), as a `frame`-phase {@link GlazeFault}. Without this handler the fault propagates
     * out of the animation-frame callback; with one, delivery stops and polling does not resume
     * until the consumer restarts scheduling (#19/#23).
     */
    onFault?: (fault: GlazeFault) => void;
    requestFrame?: (callback: FrameRequestCallback) => number;
    cancelFrame?: (handle: number) => void;
}
