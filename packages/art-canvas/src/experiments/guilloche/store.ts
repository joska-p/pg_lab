import { create } from 'zustand';

import { DEFAULT_PATTERN_ID } from './patterns';
import type { PatternId } from './patterns';

interface StoreState {
    pattern: PatternId;
    depth: number;
    frequency: number;
    twist: number;
    anisotropy: number;
    flinque: number;
    enamelHue: number;
}

const store = create<StoreState>(() => ({
    pattern: DEFAULT_PATTERN_ID,
    depth: 0.6,
    frequency: 3.0,
    twist: 0.6,
    anisotropy: 0.5,
    flinque: 0.35,
    enamelHue: 0.6,
}));

export function usePattern() {
    return store((state) => state.pattern);
}
export function setPattern(pattern: PatternId) {
    store.setState({ pattern });
}
export function useDepth() {
    return store((state) => state.depth);
}
export function setDepth(depth: number) {
    store.setState({ depth });
}
export function useFrequency() {
    return store((state) => state.frequency);
}
export function setFrequency(frequency: number) {
    store.setState({ frequency });
}
export function useTwist() {
    return store((state) => state.twist);
}
export function setTwist(twist: number) {
    store.setState({ twist });
}
export function useAnisotropy() {
    return store((state) => state.anisotropy);
}
export function setAnisotropy(anisotropy: number) {
    store.setState({ anisotropy });
}
export function useFlinque() {
    return store((state) => state.flinque);
}
export function setFlinque(flinque: number) {
    store.setState({ flinque });
}
export function useEnamelHue() {
    return store((state) => state.enamelHue);
}
export function setEnamelHue(enamelHue: number) {
    store.setState({ enamelHue });
}
