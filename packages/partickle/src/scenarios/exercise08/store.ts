import { create } from 'zustand';

import type { EffectPresetId } from './effects';
import { DEFAULT_EFFECT_PRESET, getEffectEntry } from './effects';
import type { RendererKind } from './lib/render/renderer';

export const rendererOptions = [
    { value: 'canvas2d', label: 'Canvas 2D' },
    { value: 'webgl', label: 'WebGL 2' },
] as const satisfies readonly { value: RendererKind; label: string }[];

interface StoreState {
    effect: EffectPresetId;
    wind: number;
    renderer: RendererKind;
    emitRate: number;
}

const store = create<StoreState>(() => ({
    effect: DEFAULT_EFFECT_PRESET.id,
    wind: DEFAULT_EFFECT_PRESET.forces.wind,
    renderer: 'canvas2d',
    emitRate: DEFAULT_EFFECT_PRESET.emitRate,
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

export function useEmitRate() {
    return store((state) => state.emitRate);
}

export function setEmitRate(emitRate: number) {
    store.setState({ emitRate });
}

export function useRenderer() {
    return store((state) => state.renderer);
}

export function setRenderer(renderer: RendererKind) {
    store.setState({ renderer });
}
