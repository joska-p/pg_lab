import { GlazeCanvas } from '@repo/glaze/react/GlazeCanvas';
import { useEngine, useUniforms, useView } from '@repo/glaze/react/hooks';
import { useEffect } from 'react';
import type { RefObject } from 'react';

import { createOrbitSync } from './orbitSync.ts';
import { FRACTAL_PIPELINE, REF_ORBIT_RESOURCE_ID } from './pipeline.ts';
import { computeReferenceOrbit, maxIterationsForZoom, offsetAnchor } from './referenceOrbit.ts';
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
        const orbitSync = createOrbitSync({
            view,
            anchorRef,
            uniforms,
            uploadOrbit: (orbit) => {
                activeEngine.uploadResource(
                    REF_ORBIT_RESOURCE_ID,
                    orbit.data,
                    orbit.width,
                    orbit.height,
                );
            },
            computeOrbit: computeReferenceOrbit,
            offsetAnchor,
            maxIterationsForZoom,
        });

        return () => {
            orbitSync.dispose();
        };
    }, [engine, view, uniforms, anchorRef]);

    return <GlazeCanvas pipeline={FRACTAL_PIPELINE} />;
}
