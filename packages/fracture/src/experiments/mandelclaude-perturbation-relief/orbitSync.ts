import type { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import type { View } from '@repo/glaze/core/view/View';

import { computeReferenceOrbit, maxIterationsForZoom, offsetAnchor } from './referenceOrbit.ts';
import type { Anchor, ReferenceOrbit } from './referenceOrbit.ts';

const REANCHOR_DRIFT_LIMIT = 0.25;
const ORBIT_OCTAVE_SPAN = 4;
const INTERACTIVE_BUDGET_RATIO = 0.7;
const MIN_INTERACTIVE_ITERATIONS = 400;
const MAX_INTERACTIVE_ITERATIONS = 2500;
const SETTLE_DELAY_MS = 150;

function interactiveBudgetFor(fullBudget: number): number {
    const scaled = Math.floor(fullBudget * INTERACTIVE_BUDGET_RATIO);

    return Math.min(
        fullBudget,
        MAX_INTERACTIVE_ITERATIONS,
        Math.max(MIN_INTERACTIVE_ITERATIONS, scaled),
    );
}

export interface OrbitSyncOptions {
    readonly view: View;
    readonly anchorRef: { current: Anchor };
    readonly uniforms: Uniforms;
    readonly uploadOrbit: (orbit: ReferenceOrbit) => void;
}

export interface OrbitSyncHandle {
    readonly dispose: () => void;
}

/**
 * Keeps the reference orbit and iteration budget in step with view changes. Updates are coalesced
 * to one animation frame, iterations are capped while interacting, and full detail returns after
 * the view settles.
 */
export function createOrbitSync({
    view,
    anchorRef,
    uniforms,
    uploadOrbit,
}: OrbitSyncOptions): OrbitSyncHandle {
    let isDisposed = false;
    let isInteracting = false;
    let isReanchoring = false;
    let frameRequestId: number | null = null;
    let settleTimeoutId: ReturnType<typeof setTimeout> | null = null;

    let lastAnchor: Anchor | null = null;
    let lastUploadedZoom = 0;
    let lastUploadedIterations = -1;
    let lastAppliedIterations = -1;
    let lastOrbitEscaped = false;

    function applyIterationBudget(budget: number): void {
        if (budget === lastAppliedIterations) {
            return;
        }

        uniforms.set('uMaxIterations', budget);
        lastAppliedIterations = budget;
    }

    function reanchorIfDrifted(): void {
        const drift = Math.hypot(view.center.x, view.center.y) * view.zoom;

        if (drift <= REANCHOR_DRIFT_LIMIT) {
            return;
        }

        isReanchoring = true;

        try {
            anchorRef.current = offsetAnchor(anchorRef.current, view.center.x, view.center.y);
            view.setCenter(0, 0);
        } catch (error) {
            console.error('Reanchor failed, keeping the previous anchor:', error);
        } finally {
            isReanchoring = false;
        }
    }

    function syncOrbit(): void {
        if (isDisposed) {
            return;
        }

        reanchorIfDrifted();

        const anchor = anchorRef.current;
        const fullBudget = maxIterationsForZoom(view.zoom);
        const budget = isInteracting ? interactiveBudgetFor(fullBudget) : fullBudget;
        const anchorChanged =
            lastAnchor === null || anchor.x !== lastAnchor.x || anchor.y !== lastAnchor.y;
        const zoomOctaves =
            lastUploadedZoom > 0 ? Math.abs(Math.log2(view.zoom / lastUploadedZoom)) : Infinity;
        const zoomChanged = zoomOctaves >= ORBIT_OCTAVE_SPAN;
        const budgetGrew = budget > lastUploadedIterations && !lastOrbitEscaped;

        if (!anchorChanged && !zoomChanged && !budgetGrew) {
            applyIterationBudget(budget);

            return;
        }

        const orbit = computeReferenceOrbit(anchor, view.zoom, budget);

        uploadOrbit(orbit);
        applyIterationBudget(budget);
        uniforms.set('uRefLength', orbit.length);

        lastAnchor = anchor;
        lastUploadedZoom = view.zoom;
        lastUploadedIterations = budget;
        lastOrbitEscaped = orbit.length <= budget;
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

        const immediateBudget = interactiveBudgetFor(maxIterationsForZoom(view.zoom));

        if (lastAppliedIterations === -1 || immediateBudget < lastAppliedIterations) {
            applyIterationBudget(immediateBudget);
        }

        if (settleTimeoutId !== null) {
            clearTimeout(settleTimeoutId);
        }

        settleTimeoutId = setTimeout(() => {
            settleTimeoutId = null;
            isInteracting = false;
            scheduleSync();
        }, SETTLE_DELAY_MS);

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
