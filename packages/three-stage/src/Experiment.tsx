import { ExperimentWrapper } from '@repo/ui/components/ExperimentWrapper';

import { SelectExperiment } from './components/SelectExperiment';
import { getExperimentEntry } from './experiments/registry';
import { useExperimentId } from './stores/appStore';

export function Experiment() {
    const experimentId = useExperimentId();
    const { Experiment: ActiveExperiment } = getExperimentEntry(experimentId);

    return (
        <ExperimentWrapper>
            <ActiveExperiment selector={<SelectExperiment />} />
        </ExperimentWrapper>
    );
}
