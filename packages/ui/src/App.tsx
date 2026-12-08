import { ExperimentWrapper } from '@repo/ui/components/ExperimentWrapper';
import { Select } from '@repo/ui/components/Select';
import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';

import {
    DEFAULT_SCENARIO_ENTRY,
    getScenarioEntry,
    isScenarioEntryId,
    scenarioOptions,
} from './scenarios/registry';
import type { ScenarioEntryId } from './scenarios/registry';

const styles = stylex.create({
    select: {
        position: 'absolute',
        top: 6,
        left: 6,
        zIndex: '10',
    },
});

export function App() {
    const [id, setId] = useState<ScenarioEntryId>(DEFAULT_SCENARIO_ENTRY.id);
    const { Scenario } = getScenarioEntry(id);

    function handleSelect(value: string) {
        const id = isScenarioEntryId(value) ? value : DEFAULT_SCENARIO_ENTRY.id;
        setId(id);
    }

    return (
        <main>
            <ExperimentWrapper>
                <div {...stylex.props(styles.select)}>
                    <Select options={scenarioOptions} onValueChange={handleSelect} value={id} />
                </div>

                <Scenario />
            </ExperimentWrapper>
        </main>
    );
}
