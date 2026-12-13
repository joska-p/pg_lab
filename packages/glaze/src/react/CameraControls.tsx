import { useEffect } from 'react';

import { useEngine, useGlazeControllers } from './hooks.ts';

/**
 * Declarative pan and zoom controls for the View rendered by the provider's Engine. Place beside
 * `<GlazeCanvas>` under the same `<GlazeProvider>`; a disabled provider View keeps controls idle.
 */
export interface CameraControlsProps {
    /** Active le pan (bouton du milieu par défaut). */
    readonly enablePan?: boolean;
    /** Active le zoom à la molette. */
    readonly enableZoom?: boolean;
    /** Bouton souris utilisé pour le pan (1 = bouton du milieu par défaut). */
    readonly panButton?: number;
    /** Facteur multiplicatif appliqué à chaque cran de molette (> 1). */
    readonly zoomFactor?: number;
}

export function CameraControls({
    enablePan,
    enableZoom,
    panButton,
    zoomFactor,
}: CameraControlsProps) {
    const { view } = useGlazeControllers();
    const engine = useEngine();

    useEffect(() => {
        if (!view || !engine) {
            return undefined;
        }
        return engine.bindViewControls({
            enablePan,
            enableZoom,
            panButton,
            zoomFactor,
        });
    }, [view, engine, enablePan, enableZoom, panButton, zoomFactor]);

    return null;
}
