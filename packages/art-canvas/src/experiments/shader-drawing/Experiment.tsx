import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { Clock } from '@repo/glaze/core/time/Clock';
import { CameraControls } from '@repo/glaze/react/CameraControls';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import type { ExperimentProps } from '../types';
import { Controls } from './Controls';
import { Scene } from './Scene';
import {
    useRadius,
    useAmbiant,
    useDeFormFreq,
    useDeformAmount,
    useSpecularPower,
    useSpecularStrength,
} from './store';

export function Experiment({ selector }: ExperimentProps) {
    const uRadius = useRadius();
    const uAmbiant = useAmbiant();
    const uSpecularPower = useSpecularPower();
    const uSpecularStrength = useSpecularStrength();
    const uDeformAmount = useDeformAmount();
    const uDeformFreq = useDeFormFreq();

    const [clock] = useState(() => new Clock());
    const uniforms = new Uniforms({
        uRadius,
        uAmbiant,
        uSpecularPower,
        uSpecularStrength,
        uDeformAmount,
        uDeformFreq,
    });

    return (
        <ErrorBoundary showStack={import.meta.env.DEV}>
            <GlazeProvider clock={clock} pointer={null} uniforms={uniforms}>
                <ExperimentLayout
                    panel={
                        <ErrorBoundary showStack={import.meta.env.DEV}>
                            <ControlPanel>
                                {selector}
                                <Controls />
                            </ControlPanel>
                        </ErrorBoundary>
                    }
                >
                    <ErrorBoundary showStack={import.meta.env.DEV}>
                        <Scene />
                        <CameraControls enablePan enableZoom />
                    </ErrorBoundary>
                </ExperimentLayout>
            </GlazeProvider>
        </ErrorBoundary>
    );
}
