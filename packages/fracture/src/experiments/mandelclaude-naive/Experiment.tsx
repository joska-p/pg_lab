import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { View } from '@repo/glaze/core/view/View';
import { CameraControls } from '@repo/glaze/react/CameraControls';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import type { ExperimentProps } from '../types';
import { Controls } from './Controls.tsx';
import { Scene } from './Scene';
import {
    useIterBase,
    useIterPerOctave,
    useAA,
    useBailout,
    useColorDensity,
    usePhase,
    useEdgeWidth,
    useEdgeGamma,
} from './store';

export function Experiment({ selector }: ExperimentProps) {
    const uIterBase = useIterBase();
    const uIterPerOctave = useIterPerOctave();
    const uAA = useAA();
    const uBailout = useBailout();
    const uColorDensity = useColorDensity();
    const uPhase = usePhase();
    const uEdgeWidth = useEdgeWidth();
    const uEdgeGamma = useEdgeGamma();
    const [uniforms] = useState(
        () =>
            new Uniforms({
                uIterBase,
                uIterPerOctave,
                uAA,
                uBailout,
                uColorDensity,
                uPhase,
                uEdgeWidth,
                uEdgeGamma,
            }),
    );
    const [view] = useState(() => new View({ center: { x: -0.5, y: 0 }, zoom: 0.75 }));

    return (
        <GlazeProvider view={view} pointer={null} clock={null} uniforms={uniforms}>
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
