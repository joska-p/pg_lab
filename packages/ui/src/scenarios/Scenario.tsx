import { Suspense, useState } from 'react';

import { Select } from '../components/Select';
import {
    DEFAULT_SCENARIO_ENTRY,
    getScenarioEntry,
    isScenarioEntryId,
    scenarioOptions,
} from './registry';
import type { ScenarioEntryId } from './registry';

const SCENARIO_PARAM = 'scenario';

function readScenarioFromUrl(): ScenarioEntryId {
    const param = new URLSearchParams(window.location.search).get(SCENARIO_PARAM);
    if (param !== null && isScenarioEntryId(param)) {
        return param;
    }
    return DEFAULT_SCENARIO_ENTRY.id;
}

function writeScenarioToUrl(id: ScenarioEntryId): void {
    const url = new URL(window.location.href);
    url.searchParams.set(SCENARIO_PARAM, id);
    window.history.replaceState(null, '', url);
}

export function Scenario() {
    const [id, setId] = useState<ScenarioEntryId>(readScenarioFromUrl);
    const { Scenario: ActiveScenario } = getScenarioEntry(id);

    function handleSelect(value: string) {
        const nextId = isScenarioEntryId(value) ? value : DEFAULT_SCENARIO_ENTRY.id;
        setId(nextId);
        writeScenarioToUrl(nextId);
    }

    return (
        <Suspense fallback={null}>
            <ActiveScenario
                selector={
                    <Select
                        label="Scenario"
                        options={scenarioOptions}
                        onValueChange={handleSelect}
                        value={id}
                    />
                }
            />
        </Suspense>
    );
}
