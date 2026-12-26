import { create } from 'zustand';

import type { EngineKind } from '../../engine/particleEngine';
import type { EffectPresetId } from './effects';
import { DEFAULT_EFFECT_PRESET, getEffectEntry } from './effects';

export const engineOptions = [
    { value: 'cpu', label: 'CPU' },
    { value: 'gpu', label: 'GPU' },
] as const satisfies readonly { value: EngineKind; label: string }[];

interface StoreState {
    effect: EffectPresetId;
    wind: number;
    engine: EngineKind;
}

const store = create<StoreState>(() => ({
    effect: DEFAULT_EFFECT_PRESET.id,
    wind: DEFAULT_EFFECT_PRESET.forces.wind,
    engine: 'cpu',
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

export function useEngine() {
    return store((state) => state.engine);
}

export function setEngine(engine: EngineKind) {
    store.setState({ engine });
}
