import { create } from 'zustand';

import type { ParticleForces } from '../../core/particle';

const EMIT_RATE = 110;
const FLAME_FORCES: ParticleForces = { gravity: -110, drag: 1.8 };
const BACKGROUND_COLOR = '#12100e';

interface StoreState {
    emitRate: number;
    gravity: number;
    drag: number;
    backgroundColor: string;
}

const store = create<StoreState>(() => ({
    emitRate: EMIT_RATE,
    gravity: FLAME_FORCES.gravity,
    drag: FLAME_FORCES.drag,

    backgroundColor: BACKGROUND_COLOR,
}));

export function useEmitRate() {
    return store((state) => state.emitRate);
}

export function setEmitRate(emitRate: number) {
    store.setState({ emitRate });
}

export function useGravity() {
    return store((state) => state.gravity);
}

export function setGravity(gravity: number) {
    store.setState({ gravity });
}

export function useDrag() {
    return store((state) => state.drag);
}

export function setDrag(drag: number) {
    store.setState({ drag });
}

export function useBackgroundColor() {
    return store((state) => state.backgroundColor);
}

export function setBackgroundColor(backgroundColor: string) {
    store.setState({ backgroundColor });
}
