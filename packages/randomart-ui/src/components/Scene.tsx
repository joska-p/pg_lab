import type { Clock } from '@repo/surface/core/Clock';
import { useEffect } from 'react';

import { useCompiledShader } from '../stores/artworkStore';
import { useActiveEffects } from '../stores/postProcessingStore';
import { setShaderError } from '../stores/surfaceStore';
import { AppErrorBoundary } from './AppErrorBoundary';
import { RandomArtCanvas } from './RandomArtCanvas';

interface SceneProps {
    readonly clock: Clock;
}

export function Scene({ clock }: SceneProps) {
    const compiledShader = useCompiledShader();
    const activeEffects = useActiveEffects();

    useEffect(() => () => setShaderError(null), []);

    return (
        <AppErrorBoundary>
            <RandomArtCanvas
                fragmentShader={compiledShader.source}
                animated={compiledShader.animated}
                activeEffects={activeEffects}
                clock={clock}
                onShaderError={setShaderError}
            />
        </AppErrorBoundary>
    );
}
