import { ControlPanel } from '../../components/ControlPanel';
import { ExperimentLayout } from '../../components/ExperimentLayout';
import type { ScenarioProps } from '../types';
import { RandomartPipeline } from './RandomartPipeline';

export function Scenario({ selector }: ScenarioProps) {
    return (
        <ExperimentLayout panel={<ControlPanel>{selector}</ControlPanel>}>
            <RandomartPipeline />
        </ExperimentLayout>
    );
}
