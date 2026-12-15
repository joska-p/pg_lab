import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import { Uniforms } from '../../core/pipeline/Uniforms.ts';
import { Clock } from '../../core/time/Clock.ts';
import { CameraControls } from '../../react/CameraControls.tsx';
import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import type { ScenarioProps } from '../types.ts';
import { Controls } from './Controls.tsx';
import { Scene } from './Scene.tsx';

// Eight ticks per second: slow enough to follow each generation by eye.
const TICK_INTERVAL_SECONDS = 1 / 8;

/** Minimal Conway scenario demonstrating init/tick/frame cadences and ping-pong. */
export function Scenario({ selector }: ScenarioProps) {
    const [clock] = useState(() => new Clock({ tickIntervalSeconds: TICK_INTERVAL_SECONDS }));
    const [uniforms] = useState(
        () => new Uniforms({ uBrushRadius: 1.5, uBrushErase: 0, uShowGrid: 0 }),
    );

    return (
        <GlazeProvider clock={clock} uniforms={uniforms}>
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
            <CameraControls enablePan enableZoom />
        </GlazeProvider>
    );
}
