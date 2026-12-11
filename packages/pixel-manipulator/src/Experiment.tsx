import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';

import { Controls } from './components/layout/Controls';
import { Scene } from './components/layout/Scene';

export function Experiment() {
    return (
        <ExperimentLayout stageLabel="pixel-manipulator" panel={<Controls />}>
            <Scene />
        </ExperimentLayout>
    );
}
