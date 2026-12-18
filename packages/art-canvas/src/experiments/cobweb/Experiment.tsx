import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useEffect, useState } from 'react';

import type { ExperimentProps } from '../types';
import { Controls } from './Controls';
import { Scene } from './Scene';
import { useGap } from './store';

export function Experiment({ selector }: ExperimentProps) {
    const gap = useGap();
    const [uniforms] = useState(() => new Uniforms({ uGap: gap }));

    useEffect(() => {
        uniforms.set('uGap', gap);
    }, [uniforms, gap]);

    return (
        <GlazeProvider pointer={null} view={null} uniforms={uniforms}>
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
