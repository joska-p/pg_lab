import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import { View } from '../../core/view/View.ts';
import { CameraControls } from '../../react/CameraControls.tsx';
import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import type { ExperimentProps } from '../types.ts';
import { Controls } from './Controls.tsx';
import { Scene } from './Scene.tsx';

/** Scénario Fractale (Mandelbrot) validant View, pan/zoom et le rendu à la demande. */
export function Scenario({ selector }: ExperimentProps) {
    const [view] = useState(() => new View({ center: { x: -0.5, y: 0 }, zoom: 0.75 }));

    return (
        <GlazeProvider view={view} pointer={null} clock={null}>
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
