import { create } from 'zustand';

import type { EffectEntryId } from './effects';
import { DEFAULT_EFFECT_ENTRY } from './effects';

interface StoreState {
    effect: EffectEntryId;
    wind: number;
}

const store = create<StoreState>(() => ({
    effect: DEFAULT_EFFECT_ENTRY.id,
    wind: DEFAULT_EFFECT_ENTRY.forces.wind,
}));

export function useEmitterEffect() {
    return store((state) => state.effect);
}

export function setEmitterEffect(effect: EffectEntryId) {
    store.setState({ effect });
}

export function useWind() {
    return store((state) => state.wind);
}

export function setWindt(wind: number) {
    store.setState({ wind });
}
