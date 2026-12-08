import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import { View } from '../../core/view/View.ts';
import { CameraControls } from '../../react/CameraControls.tsx';
import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import { Controls } from './Controls.tsx';
import { Scene } from './Scene.tsx';

/** Scénario Fractale (Mandelbrot) validant View, pan/zoom et le rendu à la demande. */
export function Scenario() {
    const [view] = useState(() => new View({ center: { x: -0.5, y: 0 }, zoom: 0.75 }));

    return (
        <GlazeProvider view={view} pointer={null} clock={null}>
            <ExperimentLayout panel={<Controls />}>
                <Scene />
            </ExperimentLayout>
            <CameraControls enablePan={true} enableZoom={true} />
        </GlazeProvider>
    );
}
