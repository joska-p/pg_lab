import type { Point2D, ViewportSize } from './types.ts';

/**
 * Scene coordinates are the only core convention: origin (0, 0) at the canvas center, y-axis up,
 * and the interval [-1, 1] on the smallest side (so the largest side ranges are wider in landscape
 * or portrait). The `Pointer` controller stores client coordinates; the Engine converts the full
 * current/previous history to scene coordinates at frame time with the canvas rectangle current
 * then, so a geometry change reprojects both positions together. While no pointer is present,
 * `uPointerPosition` and `uPointerPreviousPosition` read `(0, 0)` and the reserved built-in
 * `uPointerPresent` reads `0` (`1` while present); shaders decide whether to honor it.
 *
 * Converting a scene point to UV (`gl_FragCoord.xy / uResolution`, origin bottom-left) is the
 * shader's responsibility, with this canonical formula (no `uPointerUv` built-in exists):
 *
 * ```glsl
 * vec2 pointerUv = 0.5
 *     + 0.5 * uPointerPosition * (min(uResolution.x, uResolution.y) / uResolution);
 * ```
 */

/**
 * Converts a pixel position relative to the canvas top-left corner to normalized scene coordinates:
 * origin (0, 0) at the center, y-axis up, interval [-1, 1] on the smallest side.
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

/** Converts a client position (e.g. PointerEvent / WheelEvent) to a position relative to the canvas. */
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
 * Converts a client position (e.g. `PointerEvent` / `WheelEvent`) directly to the canvas's
 * normalized scene coordinates.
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
 * Converts a client-pixel delta to a delta in normalized scene coordinates (y-axis up). Returns
 * `null` when the rectangle has a zero dimension.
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
