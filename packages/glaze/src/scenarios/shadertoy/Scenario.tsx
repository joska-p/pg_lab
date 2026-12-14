import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';

import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import type { ScenarioProps } from '../types.ts';
import { Controls } from './Controls.tsx';
import { Scene } from './Scene.tsx';

/** Premier scénario Shadertoy minimal validant la façade <GlazeCanvas>. */
export function Scenario({ selector }: ScenarioProps) {
    return (
        <GlazeProvider view={null}>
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
