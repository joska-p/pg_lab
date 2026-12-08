import { useEffect } from 'react';

import type { View } from '../core/view/View.ts';
import { useEngine, useGlazeControllers } from './hooks.ts';

/**
 * Contrôle de caméra déclaratif pour une `View` (pan + zoom).
 *
 * Se place dans l'arbre de `<GlazeProvider>` aux côtés de `<GlazeCanvas>` :
 *
 * ```tsx
 * <GlazeProvider view={view} ...>
 *   <GlazeCanvas pipeline={...} />
 *   <CameraControls view={view} enablePan={true} enableZoom={true} />
 * </GlazeProvider>
 * ```
 *
 * Il récupère le moteur du `<GlazeCanvas>` via le store du contexte et délègue les interactions
 * (pan au bouton du milieu par défaut, zoom à la molette centré sur le curseur) à
 * `engine.bindViewControls`.
 */
export interface CameraControlsProps {
    /** View à piloter. Si omis, utilise la `view` du <GlazeProvider> le plus proche. */
    readonly view?: View;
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
    view: viewProp,
    enablePan,
    enableZoom,
    panButton,
    zoomFactor,
}: CameraControlsProps) {
    const { view: contextView } = useGlazeControllers();
    const engine = useEngine();
    const view = viewProp ?? contextView;

    useEffect(() => {
        if (!view || !engine) {
            return undefined;
        }
        return engine.bindViewControls(view, {
            enablePan,
            enableZoom,
            panButton,
            zoomFactor,
        });
    }, [view, engine, enablePan, enableZoom, panButton, zoomFactor]);

    return null;
}
