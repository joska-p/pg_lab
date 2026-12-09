import { create } from 'zustand';

const DEFAULT_RADIUS = 0.32;
const DEFAULT_AMBIENT = 0.16;
const DEFAULT_SPECULAR_POWER = 28.0;
const DEFAULT_SPECULAR_STRENGTH = 0.5;

const DEFAULT_DEFORM_AMOUNT = 0.09;
const DEFAULT_DEFORM_FREQ = 5.5; // fréquence (plus bas = plus large)

export interface StoreState {
    uRadius: number;
    uAmbiant: number;
    uSpecularPower: number;
    uSpecularStrength: number;
    uDeformAmount: number;
    uDeformFreq: number;
}

const store = create<StoreState>(() => ({
    uRadius: DEFAULT_RADIUS,
    uAmbiant: DEFAULT_AMBIENT,
    uSpecularPower: DEFAULT_SPECULAR_POWER,
    uSpecularStrength: DEFAULT_SPECULAR_STRENGTH,
    uDeformAmount: DEFAULT_DEFORM_AMOUNT,
    uDeformFreq: DEFAULT_DEFORM_FREQ,
}));

export function useRadius() {
    return store((state) => state.uRadius);
}

export function setRadius(uRadius: number) {
    store.setState({ uRadius });
}

export function useAmbiant() {
    return store((state) => state.uAmbiant);
}

export function setAmbiant(uAmbiant: number) {
    store.setState({ uAmbiant });
}

export function useSpecularPower() {
    return store((state) => state.uSpecularPower);
}

export function setSpecularPower(uSpecularPower: number) {
    store.setState({ uSpecularPower });
}

export function useSpecularStrength() {
    return store((state) => state.uSpecularStrength);
}

export function setSpecularStrength(uSpecularStrength: number) {
    store.setState({ uSpecularStrength });
}

export function useDeformAmount() {
    return store((state) => state.uDeformAmount);
}

export function setDeformAmount(uDeformAmount: number) {
    store.setState({ uDeformAmount });
}

export function useDeFormFreq() {
    return store((state) => state.uDeformFreq);
}

export function setDeformFreq(uDeformFreq: number) {
    store.setState({ uDeformFreq });
}
