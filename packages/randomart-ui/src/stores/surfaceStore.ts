import type { ShaderError } from '@repo/surface/gpu/ShaderError';
import { create } from 'zustand';

interface SurfaceState {
    readonly shaderError: ShaderError | null;
}

const INITIAL: SurfaceState = { shaderError: null };

const store = create<SurfaceState>(() => INITIAL);

export function useShaderError(): ShaderError | null {
    return store((state) => state.shaderError);
}

export function setShaderError(shaderError: ShaderError | null | undefined): void {
    store.setState({ shaderError: shaderError ?? null });
}

export function clearSurfaceError(): void {
    store.setState(INITIAL);
}
