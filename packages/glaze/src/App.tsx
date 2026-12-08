import { ExperimentWrapper } from '@repo/ui/components/ExperimentWrapper';
import { Select } from '@repo/ui/components/Select';
import { useState } from 'react';

import type { ScenarioEntryId } from './scenarios/registry';
import { DEFAULT_SCENARIO_ENTRY, getScenarioEntry, scenarioOptions } from './scenarios/registry';

export function App() {
    const [scenarioId, setScenarioId] = useState<ScenarioEntryId>(DEFAULT_SCENARIO_ENTRY.id);
    const { Scenario } = getScenarioEntry(scenarioId);

    return (
        <main>
            <ExperimentWrapper>
                <div style={{ position: 'absolute', bottom: '24px', right: '24px', zIndex: '10' }}>
                    <Select<ScenarioEntryId>
                        label="Choose a scenario"
                        options={scenarioOptions}
                        onValueChange={setScenarioId}
                        value={scenarioId}
                    />
                </div>

                <Scenario />
            </ExperimentWrapper>
        </main>
    );
}
