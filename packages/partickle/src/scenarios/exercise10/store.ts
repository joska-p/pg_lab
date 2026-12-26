import { create } from 'zustand';

import type { PresetId } from './presets';
import { DEFAULT_PRESET, getPreset } from './presets';

interface StoreState {
    presetId: PresetId;
    wind: number;
    vortex: number;
    flow: number;
    pointer: number;
}

const store = create<StoreState>(() => ({
    presetId: DEFAULT_PRESET.id,
    wind: DEFAULT_PRESET.forces.wind,
    vortex: 520,
    flow: 160,
    pointer: 760,
}));

export function usePresetId() {
    return store((state) => state.presetId);
}

export function setPresetId(presetId: PresetId) {
    store.setState({ presetId, wind: getPreset(presetId).forces.wind });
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
