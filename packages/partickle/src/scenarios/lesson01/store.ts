import { create } from 'zustand';

import type { EngineKind } from './lib/engine/particleEngine';
import type { RendererKind } from './lib/render/renderer';
import type { PresetId } from './presets';
import { DEFAULT_PRESET, getPreset } from './presets';

export const engineOptions = [
    { value: 'cpu', label: 'CPU' },
    { value: 'gpu', label: 'GPU' },
] as const satisfies readonly { value: EngineKind; label: string }[];

export const rendererOptions = [
    { value: 'canvas2d', label: 'Canvas 2D' },
    { value: 'webgl', label: 'WebGL' },
] as const satisfies readonly { value: RendererKind; label: string }[];

interface StoreState {
    presetId: PresetId;
    wind: number;
    vortex: number;
    flow: number;
    pointer: number;
    trail: number;
    engine: EngineKind;
    renderer: RendererKind;
}

const store = create<StoreState>(() => ({
    presetId: DEFAULT_PRESET.id,
    wind: DEFAULT_PRESET.forces.wind,
    vortex: 520,
    flow: 160,
    pointer: 760,
    trail: DEFAULT_PRESET.trail,
    engine: 'gpu',
    renderer: 'webgl',
}));

export function usePresetId() {
    return store((state) => state.presetId);
}

export function setPresetId(presetId: PresetId) {
    const preset = getPreset(presetId);

    store.setState({ presetId, wind: preset.forces.wind, trail: preset.trail });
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

export function useTrail() {
    return store((state) => state.trail);
}

export function setTrail(trail: number) {
    store.setState({ trail });
}

export function useEngine() {
    return store((state) => state.engine);
}

export function setEngine(engine: EngineKind) {
    store.setState({ engine });
}

export function useRenderer() {
    return store((state) => state.renderer);
}

export function setRenderer(renderer: RendererKind) {
    store.setState({ renderer });
}
