import { View } from '@repo/glaze/core/view/View';
import { CameraControls } from '@repo/glaze/react/CameraControls';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import { Controls } from './Controls.tsx';
import { Scene } from './Scene.tsx';

export function Experiment() {
    const [view] = useState(() => new View({ center: { x: -0.5, y: 0 }, zoom: 0.75 }));

    return (
        <GlazeProvider view={view} pointer={null} clock={null}>
            <ExperimentLayout
                panel={
                    <ErrorBoundary showStack={import.meta.env.DEV}>
                        <Controls />
                    </ErrorBoundary>
                }
            >
                <ErrorBoundary showStack={import.meta.env.DEV}>
                    <Scene />
                </ErrorBoundary>
            </ExperimentLayout>
            <CameraControls enablePan={true} enableZoom={true} />
        </GlazeProvider>
    );
}
