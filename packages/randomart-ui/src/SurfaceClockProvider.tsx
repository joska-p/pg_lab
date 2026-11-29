import { useRef } from 'react';
import type { ReactNode } from 'react';

import { SurfaceClockContext } from './surfaceClock';
import type { SurfaceClock } from './surfaceClock';

export function SurfaceClockProvider({ children }: { children: ReactNode }) {
    const ref = useRef<SurfaceClock | null>(null);
    return <SurfaceClockContext.Provider value={ref}>{children}</SurfaceClockContext.Provider>;
}
