import { ControlPanel } from '@repo/ui/components/ControlPanel';

import { SelectExperiment } from '../../components/SelectExperiment';

export function Controls() {
    return (
        <ControlPanel>
            <SelectExperiment />
        </ControlPanel>
    );
}
