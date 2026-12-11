import { Select } from '@repo/ui/components/Select';
import { useState } from 'react';

import {
    DEFAULT_SCENARIO_ENTRY,
    getScenarioEntry,
    isScenarioEntryId,
    scenarioOptions,
} from './registry';
import type { ScenarioEntryId } from './registry';

export function Scenario() {
    const [id, setId] = useState<ScenarioEntryId>(DEFAULT_SCENARIO_ENTRY.id);
    const { Scenario } = getScenarioEntry(id);

    function handleSelect(value: string) {
        const id = isScenarioEntryId(value) ? value : DEFAULT_SCENARIO_ENTRY.id;
        setId(id);
    }

    return (
        <Scenario
            selector={<Select options={scenarioOptions} onValueChange={handleSelect} value={id} />}
        />
    );
}
