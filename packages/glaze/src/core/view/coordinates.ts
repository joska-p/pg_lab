import type { Point2D, ViewportSize } from './types.ts';

/**
 * Convertit une position en pixels relative au coin haut-gauche du canvas vers le repère scène
 * normalisé : origine (0, 0) au centre, axe y vers le haut, intervalle [-1, 1] sur le plus petit
 * côté.
 */
export function screenToScene(point: Point2D, viewport: ViewportSize): Point2D {
    const smallestSide = Math.min(viewport.width, viewport.height);
    if (smallestSide <= 0) {
        return { x: 0, y: 0 };
    }
    const halfScale = smallestSide / 2;
    return {
        x: (point.x - viewport.width / 2) / halfScale,
        y: (viewport.height / 2 - point.y) / halfScale,
    };
}

/** Convertit une position client (ex. PointerEvent / WheelEvent) en position relative au canvas. */
export function clientToCanvasPoint(
    clientX: number,
    clientY: number,
    rect: Pick<DOMRect, 'left' | 'top'>,
): Point2D {
    return {
        x: clientX - rect.left,
        y: clientY - rect.top,
    };
}

/**
 * Convertit une position client (ex. `PointerEvent` / `WheelEvent`) directement vers le repère
 * scène normalisé du canvas.
 */
export function clientToScenePoint(
    clientX: number,
    clientY: number,
    rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
): Point2D {
    return screenToScene(clientToCanvasPoint(clientX, clientY, rect), {
        width: rect.width,
        height: rect.height,
    });
}

/**
 * Convertit un déplacement en pixels client vers un déplacement dans le repère scène normalisé (axe
 * y vers le haut). Retourne `null` si le rectangle a une dimension nulle.
 */
export function clientDeltaToSceneDelta(
    deltaX: number,
    deltaY: number,
    rect: Pick<DOMRect, 'width' | 'height'>,
): Point2D | null {
    const smallestSide = Math.min(rect.width, rect.height);
    if (smallestSide <= 0) {
        return null;
    }
    const halfScale = smallestSide / 2;
    return {
        x: deltaX / halfScale,
        y: -deltaY / halfScale,
    };
}
