import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';

import type { ScenarioProps } from '../types';
import { Controls } from './Controls';
import { Scene } from './Scene';

export function Scenario({ selector }: ScenarioProps) {
    return (
        <ExperimentLayout
            stageLabel="Champ de force bruité"
            panel={
                <ControlPanel>
                    {selector}
                    <Controls />
                </ControlPanel>
            }
        >
            <Scene />
        </ExperimentLayout>
    );
}
