import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import { Clock } from '../../core/time/Clock.ts';
import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import type { ExperimentProps } from '../types.ts';
import { Controls } from './Controls.tsx';
import { Scene } from './Scene.tsx';

// 8 ticks per second: fast enough to follow, slow enough to count.
const TICK_INTERVAL_SECONDS = 1 / 8;

/**
 * Speed lab: makes the tick interval and the speed observable side by side. A tick pass advances a
 * counter, a frame pass pulses from the clock time, and the controls expose both knobs.
 */
export function Scenario({ selector }: ExperimentProps) {
    const [clock] = useState(() => new Clock({ tickIntervalSeconds: TICK_INTERVAL_SECONDS }));

    return (
        <GlazeProvider clock={clock} pointer={null} view={null}>
            <ExperimentLayout
                panel={
                    <ControlPanel>
                        {selector}
                        <Controls />
                    </ControlPanel>
                }
            >
                <Scene />
            </ExperimentLayout>
        </GlazeProvider>
    );
}
