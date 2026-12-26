import { create } from 'zustand';

import type { EffectPresetId } from './effects';
import { DEFAULT_EFFECT_PRESET, getEffectEntry } from './effects';

interface StoreState {
    effect: EffectPresetId;
    wind: number;
}

const store = create<StoreState>(() => ({
    effect: DEFAULT_EFFECT_PRESET.id,
    wind: DEFAULT_EFFECT_PRESET.forces.wind,
}));

export function useEffectPreset() {
    return store((state) => state.effect);
}

export function setEmitterEffect(effect: EffectPresetId) {
    store.setState({ effect, wind: getEffectEntry(effect).forces.wind });
}

export function useWind() {
    return store((state) => state.wind);
}

export function setWind(wind: number) {
    store.setState({ wind });
}
