import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { View } from '@repo/glaze/core/view/View';
import { CameraControls } from '@repo/glaze/react/CameraControls';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useRef, useState } from 'react';

import type { ExperimentProps } from '../types';
import { Controls } from './Controls.tsx';
import { createAnchor, MAX_ZOOM } from './referenceOrbit.ts';
import type { Anchor } from './referenceOrbit.ts';
import { Scene } from './Scene.tsx';

const INITIAL_ANCHOR_X = -0.5;
const INITIAL_ANCHOR_Y = 0;
const INITIAL_ZOOM = 0.75;
// uViewZoom and dz are float32 in fragment.glsl, so zoom above ~1e35 overflows/underflows.
const FLOAT32_SAFE_MAX_ZOOM = Math.min(MAX_ZOOM, 1e35);

export function Experiment({ selector }: ExperimentProps) {
    const anchorRef = useRef<Anchor>(createAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y));
    const [view] = useState(
        () =>
            new View({
                center: { x: 0, y: 0 },
                zoom: INITIAL_ZOOM,
                maxZoom: FLOAT32_SAFE_MAX_ZOOM,
            }),
    );
    const [uniforms] = useState(() => new Uniforms({ uMaxIterations: 160, uRefLength: 2 }));

    function handleResetView(): void {
        anchorRef.current = createAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y);
        view.reset();
    }

    return (
        <GlazeProvider view={view} pointer={null} clock={null} uniforms={uniforms}>
            <ExperimentLayout
                panel={
                    <ErrorBoundary showStack={import.meta.env.DEV}>
                        <ControlPanel>
                            {selector}
                            <Controls onResetView={handleResetView} />
                        </ControlPanel>
                    </ErrorBoundary>
                }
            >
                <ErrorBoundary showStack={import.meta.env.DEV}>
                    <Scene anchorRef={anchorRef} />
                </ErrorBoundary>
            </ExperimentLayout>
            <CameraControls enablePan={true} enableZoom={true} />
        </GlazeProvider>
    );
}
