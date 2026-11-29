import { createContext, useContext } from 'react';
import type { MutableRefObject } from 'react';

export interface SurfaceClock {
    readonly time: number;
}

export type SurfaceClockRef = MutableRefObject<SurfaceClock | null>;

export const SurfaceClockContext = createContext<SurfaceClockRef | null>(null);

export function useSurfaceClockRef(): SurfaceClockRef {
    const ref = useContext(SurfaceClockContext);
    if (!ref) {
        throw new Error('useSurfaceClockRef must be used within a SurfaceClockProvider');
    }
    return ref;
}

export function readSurfaceClockTime(ref: { readonly current: SurfaceClock | null }): number {
    return ref.current?.time ?? 0;
}

export function attachSurfaceClock(
    ref: SurfaceClockRef,
    surface: { readonly clock: { readonly time: number } },
): void {
    ref.current = {
        get time() {
            return surface.clock.time;
        },
    };
}

export function detachSurfaceClock(ref: SurfaceClockRef): void {
    ref.current = null;
}
