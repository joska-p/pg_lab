import { create } from 'zustand';

import { DEFAULT_SCENARIO_ENTRY } from './registry';
import type { ScenarioEntryId } from './registry';

interface AppStore {
    scenarioId: ScenarioEntryId;
}
const appStore = create<AppStore>(() => ({
    scenarioId: DEFAULT_SCENARIO_ENTRY.id,
}));

export function useScenarioId() {
    return appStore((state) => state.scenarioId);
}

export function setScenarioId(scenarioId: ScenarioEntryId) {
    appStore.setState({
        scenarioId,
    });
}
