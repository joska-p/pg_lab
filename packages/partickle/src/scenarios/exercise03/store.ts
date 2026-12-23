import { create } from 'zustand';

import type { ParticleForces } from '../../core/particle';

const EMIT_RATE = 90;
const EMBER_FORCES: ParticleForces = { gravity: -90, drag: 1.6 };

interface StoreState {
    emitRate: number;
    gravity: number;
    drag: number;
}

const store = create<StoreState>(() => ({
    emitRate: EMIT_RATE,
    gravity: EMBER_FORCES.gravity,
    drag: EMBER_FORCES.drag,
}));

export function useEmitRate() {
    return store((state) => state.emitRate);
}

export function setEmitRate(emitRate: number) {
    store.setState({
        emitRate,
    });
}

export function useGravity() {
    return store((state) => state.gravity);
}

export function setGravity(gravity: number) {
    store.setState({
        gravity,
    });
}

export function useDrag() {
    return store((state) => state.drag);
}

export function setDrag(drag: number) {
    store.setState({
        drag,
    });
}
