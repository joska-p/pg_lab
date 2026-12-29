import { create } from 'zustand';

import type { PresetId } from './presets';
import { DEFAULT_PRESET } from './presets';

interface StoreState {
    presetId: PresetId;
}

const store = create<StoreState>(() => ({
    presetId: DEFAULT_PRESET.id,
}));

export function usePresetId() {
    return store((state) => state.presetId);
}

export function setPresetId(presetId: PresetId) {
    store.setState({ presetId });
}
