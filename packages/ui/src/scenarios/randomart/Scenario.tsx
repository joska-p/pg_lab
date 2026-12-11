import { ControlPanel } from '../../components/ControlPanel';
import { ExperimentLayout } from '../../components/ExperimentLayout';
import type { ExperimentProps } from '../types';
import { RandomartPipeline } from './RandomartPipeline';

export function Scenario({ selector }: ExperimentProps) {
    return (
        <ExperimentLayout panel={<ControlPanel>{selector}</ControlPanel>}>
            <RandomartPipeline />
        </ExperimentLayout>
    );
}
