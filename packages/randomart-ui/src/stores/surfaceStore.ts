import { create } from 'zustand';

interface SurfaceState {
    readonly shaderError: Error | null;
}

const INITIAL: SurfaceState = { shaderError: null };

const store = create<SurfaceState>(() => INITIAL);

export function useShaderError(): Error | null {
    return store((state) => state.shaderError);
}

export function setShaderError(shaderError: Error | null | undefined): void {
    store.setState({ shaderError: shaderError ?? null });
}
