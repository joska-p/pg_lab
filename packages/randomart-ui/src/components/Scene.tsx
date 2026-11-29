import { useEffect } from 'react';

import { useCompiledShader } from '../stores/artworkStore';
import { useActiveEffects } from '../stores/postProcessingStore';
import { clearSurfaceError, setShaderError } from '../stores/surfaceStore';
import { useSurfaceClockRef } from '../surfaceClock';
import { AppErrorBoundary } from './AppErrorBoundary';
import { RandomArtCanvas } from './RandomArtCanvas';

export function Scene() {
    const compiledShader = useCompiledShader();
    const activeEffects = useActiveEffects();
    const clockRef = useSurfaceClockRef();

    // Clear shader errors when the surface is unmounted (StrictMode remounts too).
    useEffect(() => clearSurfaceError, []);

    return (
        <AppErrorBoundary>
            <RandomArtCanvas
                fragmentShader={compiledShader.source}
                animated={compiledShader.animated}
                activeEffects={activeEffects}
                onShaderError={setShaderError}
                clockRef={clockRef}
            />
        </AppErrorBoundary>
    );
}
