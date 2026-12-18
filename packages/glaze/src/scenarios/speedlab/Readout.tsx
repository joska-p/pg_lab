import { Stack } from '@repo/ui/components/Stack';
import { useEffect, useRef, useState } from 'react';

import type { Clock } from '../../core/time/Clock.ts';
import { useEngine } from '../../react/hooks.ts';

// The React state is refreshed far less often than frames arrive: the readout is a debug panel.
const UPDATE_INTERVAL_MS = 100;

interface ReadoutProps {
    readonly clock: Clock;
}

interface Sample {
    readonly tickCount: number;
    readonly frameIndex: number;
    readonly elapsedSeconds: number;
    readonly realElapsedSeconds: number;
    readonly frameDeltaSeconds: number;
}

/**
 * Numeric companion to the canvas: the tick count comes from the clock, the frame values from the
 * same frame the display pass rendered, so the panel never invents a second source of truth.
 */
export function Readout({ clock }: ReadoutProps) {
    const engine = useEngine();
    const realTimeOriginRef = useRef<number | null>(null);
    const [sample, setSample] = useState<Sample>({
        tickCount: 0,
        frameIndex: 0,
        elapsedSeconds: 0,
        realElapsedSeconds: 0,
        frameDeltaSeconds: 0,
    });

    useEffect(() => {
        if (!engine) {
            return;
        }

        let lastUpdateTimestamp = 0;

        const unsubscribe = engine.subscribeFrame((frame) => {
            const origin = realTimeOriginRef.current ?? frame.timestampMilliseconds;

            realTimeOriginRef.current = origin;

            if (frame.timestampMilliseconds - lastUpdateTimestamp < UPDATE_INTERVAL_MS) {
                return;
            }

            lastUpdateTimestamp = frame.timestampMilliseconds;
            setSample({
                tickCount: clock.tickCount,
                frameIndex: frame.frameIndex,
                elapsedSeconds: frame.elapsedSeconds,
                realElapsedSeconds: (frame.timestampMilliseconds - origin) / 1000,
                frameDeltaSeconds: frame.deltaSeconds,
            });
        });

        return unsubscribe;
    }, [engine, clock]);

    return (
        <Stack gap="4" direction="horizontal" justify="between">
            <span>ticks {sample.tickCount}</span>
            <span>frame {sample.frameIndex}</span>
            <span>clock {sample.elapsedSeconds.toFixed(2)}s</span>
            <span>real {sample.realElapsedSeconds.toFixed(2)}s</span>
            <span>delta {(sample.frameDeltaSeconds * 1000).toFixed(1)}ms</span>
        </Stack>
    );
}
