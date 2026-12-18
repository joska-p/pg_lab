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

function loadScenarioFromUrl(): ScenarioEntryId {
    const param = new URLSearchParams(window.location.search).get(SCENARIO_PARAM);

    if (param !== null && isScenarioEntryId(param)) {
        return param;
    }

    return DEFAULT_SCENARIO_ENTRY.id;
}

function saveScenarioToUrl(id: ScenarioEntryId): void {
    const url = new URL(window.location.href);

    url.searchParams.set(SCENARIO_PARAM, id);
    window.history.replaceState(null, '', url);
}

interface ScenarioProps {
    readonly syncUrl?: boolean;
}

export function Scenario({ syncUrl = true }: ScenarioProps) {
    const [id, setId] = useState<ScenarioEntryId>(() =>
        syncUrl ? loadScenarioFromUrl() : DEFAULT_SCENARIO_ENTRY.id,
    );
    const { Scenario: ActiveScenario } = getScenarioEntry(id);

    function handleSelect(nextId: ScenarioEntryId) {
        setId(nextId);

        if (syncUrl) {
            saveScenarioToUrl(nextId);
        }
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

export function Experiment() {
    return <Scenario syncUrl={false} />;
}
