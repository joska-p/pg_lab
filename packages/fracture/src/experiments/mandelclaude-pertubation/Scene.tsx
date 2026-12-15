import { GlazeCanvas } from '@repo/glaze/react/GlazeCanvas';
import { useEngine, useUniforms, useView } from '@repo/glaze/react/hooks';
import { useEffect } from 'react';
import type { RefObject } from 'react';

import { FRACTAL_PIPELINE, REF_ORBIT_RESOURCE_ID } from './pipeline.ts';
import { computeReferenceOrbit, maxIterationsForZoom, offsetAnchor } from './referenceOrbit.ts';
import type { Anchor } from './referenceOrbit.ts';

const REANCHOR_DRIFT_THRESHOLD = 0.25;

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
