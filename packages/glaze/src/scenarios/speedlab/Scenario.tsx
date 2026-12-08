import { useState } from 'react';

import { Clock } from '../../core/time/Clock.ts';
import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import { Controls } from './Controls.tsx';
import { Scene } from './Scene.tsx';

// 8 ticks per second: fast enough to follow, slow enough to count.
const TICK_INTERVAL_SECONDS = 1 / 8;

/**
 * Speed lab: makes the tick interval and the speed observable side by side. A tick pass advances a
 * counter, a frame pass pulses from the clock time, and the controls expose both knobs.
 */
export function Scenario() {
    const [clock] = useState(() => new Clock({ tickIntervalSeconds: TICK_INTERVAL_SECONDS }));

    return (
        <GlazeProvider clock={clock} pointer={null} view={null}>
            <main style={{ position: 'relative', height: '100vh', overflow: 'hidden' }}>
                <Scene />
                <Controls />
            </main>
        </GlazeProvider>
    );
}
