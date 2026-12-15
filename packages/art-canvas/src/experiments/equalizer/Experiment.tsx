import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import type { ExperimentProps } from '../types';
import { Controls } from './Controls';
import { Scene } from './Scene';

export function Experiment({ selector }: ExperimentProps) {
    const [uniforms] = useState(
        () => new Uniforms({ uDivisions: 5, uLightness: 0.7, uChroma: 0.15 }),
    );

    return (
        <GlazeProvider clock={null} uniforms={uniforms}>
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
        </GlazeProvider>
    );
}
