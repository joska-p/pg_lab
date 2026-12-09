import type { PipelineDescription } from '@repo/glaze/core/pipeline/types';
import { GlazeCanvas } from '@repo/glaze/react/GlazeCanvas';
import { useEngine, useUniforms, useView } from '@repo/glaze/react/hooks';
import { useEffect } from 'react';
import type { RefObject } from 'react';

import MANDELBROT_FRAGMENT_SHADER from './fragment.glsl?raw';
import {
    computeReferenceOrbit,
    maxIterationsForZoom,
    offsetAnchor,
    ORBIT_TEXTURE_WIDTH,
} from './referenceOrbit.ts';
import type { Anchor } from './referenceOrbit.ts';

const REF_ORBIT_RESOURCE_ID = 'refOrbit';
const REANCHOR_DRIFT_THRESHOLD = 0.25;

const FRACTAL_PIPELINE: PipelineDescription = {
    resources: [
        {
            id: REF_ORBIT_RESOURCE_ID,
            width: ORBIT_TEXTURE_WIDTH,
            height: 1,
            wrap: 'clamp',
            format: 'rg32f',
        },
    ],
    passes: [
        {
            id: 'mandelbrot',
            cadence: 'frame',
            fragmentShader: MANDELBROT_FRAGMENT_SHADER,
            reads: [{ uniform: 'uRefOrbit', resource: REF_ORBIT_RESOURCE_ID }],
            target: 'screen',
        },
    ],
};

export interface SceneProps {
    readonly anchorRef: RefObject<Anchor>;
}

export function Scene({ anchorRef }: SceneProps) {
    const engine = useEngine();
    const view = useView();
    const uniforms = useUniforms();

    useEffect(() => {
        if (!engine) {
            return undefined;
        }

        const activeEngine = engine;
        let isReanchoring = false;
        let lastAnchor: Anchor | null = null;
        let lastMaxIterations = -1;
        let lastOrbitZoom = 0;

        function syncOrbit(): void {
            if (isReanchoring) {
                return;
            }

            const currentZoom = view.zoom;
            const drift = Math.hypot(view.center.x, view.center.y) * currentZoom;
            if (drift > REANCHOR_DRIFT_THRESHOLD) {
                isReanchoring = true;
                try {
                    const nextAnchor = offsetAnchor(
                        anchorRef.current,
                        view.center.x,
                        view.center.y,
                    );
                    anchorRef.current = nextAnchor;
                    view.setCenter(0, 0);
                    isReanchoring = false;
                } catch (error) {
                    console.error('Reanchor failed, keeping previous anchor:', error);
                    isReanchoring = false;
                }
            }

            const anchor = anchorRef.current;
            const maxIterations = maxIterationsForZoom(currentZoom);
            const zoomOctaveDelta =
                lastOrbitZoom > 0 ? Math.abs(Math.log2(currentZoom / lastOrbitZoom)) : Infinity;

            if (
                anchor === lastAnchor &&
                maxIterations === lastMaxIterations &&
                zoomOctaveDelta < 4
            ) {
                return;
            }

            const orbit = computeReferenceOrbit(anchor, currentZoom, maxIterations);
            activeEngine.uploadResource(
                REF_ORBIT_RESOURCE_ID,
                orbit.data,
                orbit.width,
                orbit.height,
            );
            uniforms.set('uMaxIterations', maxIterations);
            uniforms.set('uRefLength', orbit.length);

            lastAnchor = anchor;
            lastMaxIterations = maxIterations;
            lastOrbitZoom = currentZoom;
        }

        syncOrbit();
        return view.subscribe(syncOrbit);
    }, [engine, view, uniforms, anchorRef]);

    return <GlazeCanvas pipeline={FRACTAL_PIPELINE} />;
}
