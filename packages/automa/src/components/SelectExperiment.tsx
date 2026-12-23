import { Select } from '@repo/ui/components/Select';

import { experimentOptions } from '../experiments/registry';
import { useExperimentId, setExperimentId } from '../stores/appStore';

export function SelectExperiment() {
    const experimentId = useExperimentId();

    return (
        <Select
            label="Choose an experiment"
            options={experimentOptions}
            onValueChange={setExperimentId}
            value={experimentId}
        />
    );
}
