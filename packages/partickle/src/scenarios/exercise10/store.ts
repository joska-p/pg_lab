import { create } from 'zustand';

import type { PresetId } from './presets';
import { DEFAULT_PRESET, getPreset } from './presets';

interface StoreState {
    preset: PresetId;
    wind: number;
    vortex: number;
    flow: number;
    pointer: number;
}

const store = create<StoreState>(() => ({
    preset: DEFAULT_PRESET.id,
    wind: DEFAULT_PRESET.forces.wind,
    vortex: 520,
    flow: 160,
    pointer: 760,
}));

export function usePreset() {
    return store((state) => state.preset);
}

export function setPreset(preset: PresetId) {
    store.setState({ preset, wind: getPreset(preset).forces.wind });
}

export function useWind() {
    return store((state) => state.wind);
}

export function setWind(wind: number) {
    store.setState({ wind });
}

export function useVortex() {
    return store((state) => state.vortex);
}

export function setVortex(vortex: number) {
    store.setState({ vortex });
}

export function useFlow() {
    return store((state) => state.flow);
}

export function setFlow(flow: number) {
    store.setState({ flow });
}

export function usePointer() {
    return store((state) => state.pointer);
}

export function setPointer(pointer: number) {
    store.setState({ pointer });
}
