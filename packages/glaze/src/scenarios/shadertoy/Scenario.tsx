import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import { createShadertoyAdapter } from '../../core/shadertoy/adapter.ts';
import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import type { ExperimentProps } from '../types.ts';
import { Controls } from './Controls.tsx';
import { DEFAULT_FRAGMENT_SHADER, Scene } from './Scene.tsx';

/** Premier scénario Shadertoy minimal validant la façade <GlazeCanvas>. */
export function Scenario({ selector }: ExperimentProps) {
    const [adapter] = useState(() =>
        createShadertoyAdapter({
            fragmentShader: DEFAULT_FRAGMENT_SHADER,
        }),
    );

    return (
        <GlazeProvider view={null}>
            <ExperimentLayout
                panel={
                    <ControlPanel>
                        {selector}
                        <Controls resetAdapter={adapter.reset} />
                    </ControlPanel>
                }
            >
                <Scene adapter={adapter} />
            </ExperimentLayout>
        </GlazeProvider>
    );
}
