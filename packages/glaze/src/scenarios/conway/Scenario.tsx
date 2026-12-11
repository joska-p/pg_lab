import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import { Uniforms } from '../../core/pipeline/Uniforms.ts';
import { Clock } from '../../core/time/Clock.ts';
import { CameraControls } from '../../react/CameraControls.tsx';
import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import type { ExperimentProps } from '../types.ts';
import { Controls } from './Controls.tsx';
import { Scene } from './Scene.tsx';

const GRID_SIZE = 128;

// 8 ticks par seconde : assez lent pour suivre les générations à l'œil.
const TICK_INTERVAL_SECONDS = 1 / 8;

/** Scénario Conway minimal validant les cadences init/tick/frame et le ping-pong. */
export function Scenario({ selector }: ExperimentProps) {
    const [clock] = useState(() => new Clock({ tickIntervalSeconds: TICK_INTERVAL_SECONDS }));
    const [uniforms] = useState(
        () => new Uniforms({ uGridSize: [GRID_SIZE, GRID_SIZE], uBrushRadius: 1.5, uShowGrid: 0 }),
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
            <CameraControls enablePan={true} enableZoom={true} />
        </GlazeProvider>
    );
}
