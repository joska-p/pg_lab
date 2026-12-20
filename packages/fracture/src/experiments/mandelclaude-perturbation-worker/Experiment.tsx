import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { View } from '@repo/glaze/core/view/View';
import { CameraControls } from '@repo/glaze/react/CameraControls';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useRef, useState } from 'react';

import type { ExperimentProps } from '../types';
import { Controls } from './Controls.tsx';
import {
    DEFAULT_AA,
    DEFAULT_BAILOUT,
    DEFAULT_COLOR_DENSITY,
    DEFAULT_EDGE_GAMMA,
    DEFAULT_EDGE_WIDTH,
    DEFAULT_PHASE,
} from './defaults.ts';
import { createAnchor, MAX_ZOOM } from './referenceOrbit.ts';
import type { Anchor } from './referenceOrbit.ts';
import { Scene } from './Scene.tsx';

const INITIAL_ANCHOR_X = -0.5;
const INITIAL_ANCHOR_Y = 0;
const INITIAL_ZOOM = 0.75;

export function Experiment({ selector }: ExperimentProps) {
    const anchorRef = useRef<Anchor>(createAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y));
    const [view] = useState(
        () =>
            new View({
                center: { x: 0, y: 0 },
                zoom: INITIAL_ZOOM,
                maxZoom: MAX_ZOOM,
            }),
    );
    const [uniforms] = useState(
        () =>
            new Uniforms({
                uMaxIterations: 160,
                uRefLength: 2,
                uAA: DEFAULT_AA,
                uBailout: DEFAULT_BAILOUT,
                uColorDensity: DEFAULT_COLOR_DENSITY,
                uPhase: DEFAULT_PHASE,
                uEdgeWidth: DEFAULT_EDGE_WIDTH,
                uEdgeGamma: DEFAULT_EDGE_GAMMA,
            }),
    );

    function handleResetView(): void {
        anchorRef.current = createAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y);
        view.reset();
    }

    return (
        <GlazeProvider view={view} pointer={null} clock={null} uniforms={uniforms}>
            <ExperimentLayout
                panel={
                    <ControlPanel>
                        {selector}
                        <Controls onResetView={handleResetView} />
                    </ControlPanel>
                }
            >
                <Scene anchorRef={anchorRef} />
            </ExperimentLayout>
            <CameraControls enablePan enableZoom />
        </GlazeProvider>
    );
}
