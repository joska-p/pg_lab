import { create } from 'zustand';

import { DEFAULT_NOISE_SCALE, DEFAULT_NOISE_SPEED } from '../../core/forceField';
import type { EngineKind } from '../../engine/types';

export const engineOptions = [
    { value: 'cpu', label: 'CPU' },
    { value: 'gpu', label: 'GPU' },
] as const satisfies readonly { value: EngineKind; label: string }[];

interface NoiseFieldState {
    noiseScale: number;
    noiseSpeed: number;
    strength: number;
    drag: number;
    burstSize: number;
    showField: boolean;
    engine: EngineKind;
}

const store = create<NoiseFieldState>(() => ({
    noiseScale: DEFAULT_NOISE_SCALE,
    noiseSpeed: DEFAULT_NOISE_SPEED,
    strength: 720,
    drag: 0.85,
    burstSize: 80,
    showField: true,
    engine: 'cpu',
}));

export function useNoiseScale() {
    return store((state) => state.noiseScale);
}

export function setNoiseScale(noiseScale: number) {
    store.setState({ noiseScale });
}

export function useNoiseSpeed() {
    return store((state) => state.noiseSpeed);
}

export function setNoiseSpeed(noiseSpeed: number) {
    store.setState({ noiseSpeed });
}

export function useStrength() {
    return store((state) => state.strength);
}

export function setStrength(strength: number) {
    store.setState({ strength });
}

export function useDrag() {
    return store((state) => state.drag);
}

export function setDrag(drag: number) {
    store.setState({ drag });
}

export function useBurstSize() {
    return store((state) => state.burstSize);
}

export function setBurstSize(burstSize: number) {
    store.setState({ burstSize });
}

export function useShowField() {
    return store((state) => state.showField);
}

export function setShowField(showField: boolean) {
    store.setState({ showField });
}

export function useEngine() {
    return store((state) => state.engine);
}

export function setEngine(engine: EngineKind) {
    store.setState({ engine });
}
