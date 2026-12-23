import { create } from 'zustand';

import type { ScenarioEntryId } from './registry';

interface AppStore {
    scenarioId: ScenarioEntryId;
}
const appStore = create<AppStore>(() => ({
    scenarioId: 'exercise01',
}));

export function useScenarioId() {
    return appStore((state) => state.scenarioId);
}

export function setScenarioId(scenarioId: ScenarioEntryId) {
    appStore.setState({
        scenarioId,
    });
}
