import { Clock } from '@repo/surface/core/Clock';
import { create } from 'zustand';

interface StoreState {
    gap: number;
}

const store = create<StoreState>(() => ({
    gap: 0.05,
}));

/** Module-scoped clock shared between Spirale scene and controls. */
export const clock = new Clock();

export function useGap() {
    return store((s) => s.gap);
}
export function setGap(gap: number) {
    store.setState({ gap });
}
