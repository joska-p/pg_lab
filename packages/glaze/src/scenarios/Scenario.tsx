import { Select } from '@repo/ui/components/Select';
import { Suspense, useState } from 'react';

import type { ScenarioEntryId } from './registry';
import { DEFAULT_SCENARIO_ENTRY, getScenarioEntry, scenarioOptions } from './registry';

export function Scenario() {
    const [scenarioId, setScenarioId] = useState<ScenarioEntryId>(DEFAULT_SCENARIO_ENTRY.id);
    const { Scenario: ActiveScenario } = getScenarioEntry(scenarioId);

    return (
        <Suspense fallback={<p>Loading scenario…</p>}>
            <ActiveScenario
                selector={
                    <Select<ScenarioEntryId>
                        label="Choose a scenario"
                        options={scenarioOptions}
                        onValueChange={setScenarioId}
                        value={scenarioId}
                    />
                }
            />
        </Suspense>
    );
}
