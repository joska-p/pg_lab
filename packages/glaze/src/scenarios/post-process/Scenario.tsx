import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import { Uniforms } from '../../core/pipeline/Uniforms.ts';
import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import type { ExperimentProps } from '../types.ts';
import { Controls } from './Controls.tsx';
import { Scene } from './Scene.tsx';

export function Scenario({ selector }: ExperimentProps) {
    const [uniforms] = useState(() => new Uniforms({ uIntensity: 1 }));

    return (
        <GlazeProvider uniforms={uniforms} pointer={null}>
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
