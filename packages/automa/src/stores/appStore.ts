import { create } from 'zustand';

import { DEFAULT_EXPERIMENT_ENTRY } from '../experiments/registry';
import type { ExperimentEntryId } from '../experiments/registry';

interface AppStore {
    experimentId: ExperimentEntryId;
}
const appStore = create<AppStore>(() => ({
    experimentId: DEFAULT_EXPERIMENT_ENTRY.id,
}));

export function useExperimentId() {
    return appStore((state) => state.experimentId);
}

export function setExperimentId(experimentId: ExperimentEntryId) {
    appStore.setState({ experimentId });
}
