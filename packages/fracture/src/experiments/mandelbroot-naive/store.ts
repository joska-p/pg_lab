import { create } from 'zustand';

type Phase = [number, number, number];

interface Store {
    uIterBase: number;
    uIterBaseOctave: number;
    uAA: number;
    uBailout: number;
    uColorDensity: number;
    uPhase: Phase;
    uEdgeWidth: number;
    uEdgeGama: number;
}

export const DEFAULT_ITERBASE = 160;
export const DEFAULT_ITERBASE_OCTAVE = 40;
export const DEFAULT_AA = 2;
export const DEFAULT_BAILOUT = 16;
export const DEFAULT_COLOR_DENSITY = 3;
export const DEFAULT_PHASE = [0, 0.7, 1.4] satisfies Phase;
export const DEFAULT_EDGE_WIDTH = 1;
export const DEFAULT_EDGE_GAMMA = 0.5;

const store = create<Store>(() => ({
    uIterBase: DEFAULT_ITERBASE,
    uIterBaseOctave: DEFAULT_ITERBASE_OCTAVE,
    uAA: DEFAULT_AA,
    uBailout: DEFAULT_BAILOUT,
    uColorDensity: DEFAULT_COLOR_DENSITY,
    uPhase: DEFAULT_PHASE,
    uEdgeWidth: DEFAULT_EDGE_WIDTH,
    uEdgeGama: DEFAULT_EDGE_GAMMA,
}));

export function useIterBase() {
    return store((state) => state.uIterBase);
}

export function setIterBase(uIterBase: number) {
    store.setState({ uIterBase });
}

export function useIterBaseOctave() {
    return store((state) => state.uIterBaseOctave);
}

export function setIterBaseOctave(uIterBaseOctave: number) {
    store.setState({ uIterBaseOctave });
}

export function useAA() {
    return store((state) => state.uAA);
}

export function setAA(uAA: number) {
    store.setState({ uAA });
}

export function useBailout() {
    return store((state) => state.uBailout);
}

export function setBailout(uBailout: number) {
    store.setState({ uBailout });
}

export function useColorDensity() {
    return store((state) => state.uColorDensity);
}

export function setColorDensity(uColorDensity: number) {
    store.setState({ uColorDensity });
}

export function usePhase() {
    return store((state) => state.uPhase);
}

export function setPhase(uPhase: Phase) {
    store.setState({ uPhase });
}

export function useEdgeWidth() {
    return store((state) => state.uEdgeWidth);
}

export function setEdgeWidth(uEdgeWidth: number) {
    store.setState({ uEdgeWidth });
}

export function useEdgeGamma() {
    return store((state) => state.uEdgeGama);
}

export function setEdgeGamma(uEdgeGama: number) {
    store.setState({ uEdgeGama });
}
