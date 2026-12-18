import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { Clock } from '@repo/glaze/core/time/Clock';
import { CameraControls } from '@repo/glaze/react/CameraControls';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useEffect, useState } from 'react';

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
    const [uniforms] = useState(
        () =>
            new Uniforms({
                uRadius,
                uAmbiant,
                uSpecularPower,
                uSpecularStrength,
                uDeformAmount,
                uDeformFreq,
            }),
    );

    useEffect(() => {
        uniforms.set('uRadius', uRadius);
        uniforms.set('uAmbiant', uAmbiant);
        uniforms.set('uSpecularPower', uSpecularPower);
        uniforms.set('uSpecularStrength', uSpecularStrength);
        uniforms.set('uDeformAmount', uDeformAmount);
        uniforms.set('uDeformFreq', uDeformFreq);
    }, [
        uniforms,
        uRadius,
        uAmbiant,
        uSpecularPower,
        uSpecularStrength,
        uDeformAmount,
        uDeformFreq,
    ]);

    return (
        <GlazeProvider clock={clock} pointer={null} uniforms={uniforms}>
            <ExperimentLayout
                panel={
                    <ControlPanel>
                        {selector}
                        <Controls />
                    </ControlPanel>
                }
            >
                <Scene />
                <CameraControls enablePan enableZoom />
            </ExperimentLayout>
        </GlazeProvider>
    );
}
