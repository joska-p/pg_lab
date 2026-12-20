import { GlazeCanvas } from '@repo/glaze/react/GlazeCanvas';
import { useEngine, useUniforms, useView } from '@repo/glaze/react/hooks';
import { useEffect } from 'react';
import type { RefObject } from 'react';

import { createOrbitSync } from './orbitSync.ts';
import { createReferenceOrbitWorker } from './orbitWorker.ts';
import { FRACTAL_PIPELINE, REFERENCE_ORBIT_RESOURCE_ID } from './pipeline.ts';
import { ORBIT_TEXTURE_HEIGHT, ORBIT_TEXTURE_WIDTH } from './referenceOrbit.ts';
import type { Anchor } from './referenceOrbit.ts';

export interface SceneProps {
    readonly anchorRef: RefObject<Anchor>;
}

export function Scene({ anchorRef }: SceneProps) {
    const engine = useEngine();
    const view = useView();
    const uniforms = useUniforms();

    useEffect(() => {
        if (!engine) {
            return;
        }

        const activeEngine = engine;
        const orbitWorker = createReferenceOrbitWorker();
        const orbitSync = createOrbitSync({
            view,
            anchorRef,
            uniforms,
            uploadOrbit: (orbit) => {
                activeEngine.uploadResource(
                    REFERENCE_ORBIT_RESOURCE_ID,
                    orbit.texels,
                    ORBIT_TEXTURE_WIDTH,
                    ORBIT_TEXTURE_HEIGHT,
                );
            },
            requestOrbit: (anchor, zoom, maxIterations) =>
                orbitWorker.compute({ anchor, zoom, maxIterations }),
        });

        return () => {
            orbitSync.dispose();
            orbitWorker.dispose();
        };
    }, [engine, view, uniforms, anchorRef]);

    return <GlazeCanvas pipeline={FRACTAL_PIPELINE} />;
}
