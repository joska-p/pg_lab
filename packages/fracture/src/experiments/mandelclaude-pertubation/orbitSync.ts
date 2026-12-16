import type { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import type { View } from '@repo/glaze/core/view/View';

import type { Anchor, ReferenceOrbit } from './referenceOrbit.ts';

const DEFAULT_REANCHOR_DRIFT_THRESHOLD = 0.25;
const DEFAULT_OCTAVE_THRESHOLD = 4;
const DEFAULT_INTERACTIVE_MAX_ITERATIONS = 400;
const DEFAULT_SETTLE_DELAY_MS = 150;

export interface OrbitSyncOptions {
    readonly view: View;
    readonly anchorRef: { current: Anchor };
    readonly uniforms: Uniforms;
    readonly uploadOrbit: (orbit: ReferenceOrbit) => void;
    readonly computeOrbit: (anchor: Anchor, zoom: number, maxIterations: number) => ReferenceOrbit;
    readonly offsetAnchor: (anchor: Anchor, dx: number, dy: number) => Anchor;
    readonly maxIterationsForZoom: (zoom: number) => number;
    readonly reanchorDriftThreshold?: number;
    readonly octaveThreshold?: number;
    readonly interactiveMaxIterations?: number;
    readonly settleDelayMs?: number;
}

export interface OrbitSyncHandle {
    readonly dispose: () => void;
}

/**
 * Synchronizes the BigInt reference orbit and GPU iteration budget with `View` changes. Coalesces
 * per-tick updates onto `requestAnimationFrame` and caps iterations during active zoom/pan before
 * refining to the full budget once interaction settles.
 */
export function createOrbitSync(options: OrbitSyncOptions): OrbitSyncHandle {
    const {
        view,
        anchorRef,
        uniforms,
        uploadOrbit,
        computeOrbit,
        offsetAnchor,
        maxIterationsForZoom,
        reanchorDriftThreshold = DEFAULT_REANCHOR_DRIFT_THRESHOLD,
        octaveThreshold = DEFAULT_OCTAVE_THRESHOLD,
        interactiveMaxIterations = DEFAULT_INTERACTIVE_MAX_ITERATIONS,
        settleDelayMs = DEFAULT_SETTLE_DELAY_MS,
    } = options;

    let isDisposed = false;
    let isReanchoring = false;
    let isInteracting = false;
    let frameRequestId: number | null = null;
    let settleTimeoutId: ReturnType<typeof setTimeout> | null = null;

    let lastAnchor: Anchor | null = null;
    let lastOrbitZoom = 0;
    let lastOrbitMaxIterations = -1;
    let lastOrbitEscaped = false;
    let lastUniformMaxIterations = -1;

    function setUniformMaxIterations(value: number): void {
        if (value !== lastUniformMaxIterations) {
            uniforms.set('uMaxIterations', value);
            lastUniformMaxIterations = value;
        }
    }

    function syncOrbit(): void {
        if (isDisposed || isReanchoring) {
            return;
        }

        const currentZoom = view.zoom;
        const drift = Math.hypot(view.center.x, view.center.y) * currentZoom;
        if (drift > reanchorDriftThreshold) {
            isReanchoring = true;
            try {
                const nextAnchor = offsetAnchor(anchorRef.current, view.center.x, view.center.y);
                anchorRef.current = nextAnchor;
                view.setCenter(0, 0);
            } catch (error) {
                console.error('Reanchor failed, keeping previous anchor:', error);
            } finally {
                isReanchoring = false;
            }
        }

        const anchor = anchorRef.current;
        const fullMaxIterations = maxIterationsForZoom(currentZoom);
        const effectiveMaxIterations = isInteracting
            ? Math.min(fullMaxIterations, interactiveMaxIterations)
            : fullMaxIterations;

        const isAnchorChanged =
            lastAnchor === null || anchor.x !== lastAnchor.x || anchor.y !== lastAnchor.y;
        const zoomOctaveDelta =
            lastOrbitZoom > 0 ? Math.abs(Math.log2(currentZoom / lastOrbitZoom)) : Infinity;
        const isOctaveExceeded = zoomOctaveDelta >= octaveThreshold;
        const needsMoreIterations =
            effectiveMaxIterations > lastOrbitMaxIterations && !lastOrbitEscaped;

        if (!isAnchorChanged && !isOctaveExceeded && !needsMoreIterations) {
            setUniformMaxIterations(effectiveMaxIterations);
            return;
        }

        const orbit = computeOrbit(anchor, currentZoom, effectiveMaxIterations);
        uploadOrbit(orbit);
        setUniformMaxIterations(effectiveMaxIterations);
        uniforms.set('uRefLength', orbit.length);

        lastAnchor = anchor;
        lastOrbitZoom = currentZoom;
        lastOrbitMaxIterations = effectiveMaxIterations;
        lastOrbitEscaped = orbit.length <= effectiveMaxIterations;
    }

    function scheduleSync(): void {
        if (isDisposed || frameRequestId !== null) {
            return;
        }
        frameRequestId = requestAnimationFrame(() => {
            frameRequestId = null;
            syncOrbit();
        });
    }

    function handleViewChange(): void {
        if (isDisposed || isReanchoring) {
            return;
        }
        isInteracting = true;
        const immediateBudget = Math.min(maxIterationsForZoom(view.zoom), interactiveMaxIterations);
        if (lastUniformMaxIterations === -1 || immediateBudget < lastUniformMaxIterations) {
            setUniformMaxIterations(immediateBudget);
        }

        if (settleTimeoutId !== null) {
            clearTimeout(settleTimeoutId);
        }
        settleTimeoutId = setTimeout(() => {
            settleTimeoutId = null;
            isInteracting = false;
            scheduleSync();
        }, settleDelayMs);

        scheduleSync();
    }

    syncOrbit();
    const unsubscribe = view.subscribe(handleViewChange);

    return {
        dispose(): void {
            if (isDisposed) {
                return;
            }
            isDisposed = true;
            unsubscribe();
            if (frameRequestId !== null) {
                cancelAnimationFrame(frameRequestId);
                frameRequestId = null;
            }
            if (settleTimeoutId !== null) {
                clearTimeout(settleTimeoutId);
                settleTimeoutId = null;
            }
        },
    };
}
