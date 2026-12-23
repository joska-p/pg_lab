import { Select } from '@repo/ui/components/Select';

import { scenarioOptions } from '../registry';
import { useScenarioId, setScenarioId } from '../store';

export function SelectScenario() {
    const scenarionId = useScenarioId();

    return (
        <Select
            label="Choose an scenario"
            options={scenarioOptions}
            onValueChange={setScenarioId}
            value={scenarionId}
        />
    );
}
