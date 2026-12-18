import { useEffect } from 'react';

import { useEngine, useGlazeControllers } from './hooks.ts';

/**
 * Declarative pan and zoom controls for the View rendered by the provider's Engine. Place beside
 * `<GlazeCanvas>` under the same `<GlazeProvider>`; a disabled provider View keeps controls idle.
 */
export interface CameraControlsProps {
    /** Enables pan (middle button by default). */
    readonly enablePan?: boolean;
    /** Enables wheel zoom. */
    readonly enableZoom?: boolean;
    /** Mouse button used for pan (1 = middle button by default). */
    readonly panButton?: number;
    /** Multiplicative factor applied per wheel notch (> 1). */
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
            return;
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
