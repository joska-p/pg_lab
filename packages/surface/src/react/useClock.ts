import { useSyncExternalStore } from 'react';

import type { Clock } from '../core/Clock';

/**
 * Subscribes to a `Clock` instance and returns its current control version number.
 *
 * Re-renders only when playback control state changes (`play`, `pause`, `reset`), not on every
 * animation frame tick. Read `clock.isPlaying` or `clock.time` directly from the clock instance.
 *
 * ```tsx
 * useClock(clock);
 * // re-renders when play/pause/reset is called → read clock.isPlaying
 * ```
 */
export function useClock(clock: Clock): number {
    return useSyncExternalStore(
        (notify) => clock.subscribe(notify),
        () => clock.getVersion(),
    );
}
