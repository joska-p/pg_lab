import type { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import type { View } from '@repo/glaze/core/view/View';

import { createLatestTaskRunner } from './latestTaskRunner.ts';
import type { LatestTaskRunner } from './latestTaskRunner.ts';
import { computeOrbitHeadroom, maxIterationsForZoom, offsetAnchor } from './referenceOrbit.ts';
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
    readonly requestOrbit: (
        anchor: Anchor,
        zoom: number,
        maxIterations: number,
    ) => Promise<ReferenceOrbit>;
}

interface OrbitDescriptor {
    readonly anchor: Anchor;
    readonly zoom: number;
    readonly maxIterations: number;
}

interface UploadedOrbit extends OrbitDescriptor {
    readonly escaped: boolean;
}

interface OrbitRequest extends OrbitDescriptor {
    readonly budget: number;
}

export interface OrbitSyncHandle {
    readonly dispose: () => void;
}

function isSameViewWithinOctave(
    descriptor: OrbitDescriptor,
    anchor: Anchor,
    zoom: number,
): boolean {
    const isSameAnchor = anchor.x === descriptor.anchor.x && anchor.y === descriptor.anchor.y;
    const zoomOctaves = Math.abs(Math.log2(zoom / descriptor.zoom));

    return isSameAnchor && zoomOctaves < ORBIT_OCTAVE_SPAN;
}

/**
 * Keeps the reference orbit and iteration budget in step with view changes. Orbit computations run
 * off the main thread through `requestOrbit`, with at most one in-flight request plus the latest
 * pending one. Iterations are capped while interacting, computed with headroom, and refined to full
 * detail after the view settles.
 */
export function createOrbitSync({
    view,
    anchorRef,
    uniforms,
    uploadOrbit,
    requestOrbit,
}: OrbitSyncOptions): OrbitSyncHandle {
    let isDisposed = false;
    let isInteracting = false;
    let isReanchoring = false;
    let frameRequestId: number | null = null;
    let settleTimeoutId: ReturnType<typeof setTimeout> | null = null;

    let lastUpload: UploadedOrbit | null = null;
    let activeRequest: OrbitRequest | null = null;
    let lastUniformIterations = -1;
    let runner: LatestTaskRunner<OrbitRequest> | null = null;

    function applyIterationBudget(budget: number): void {
        if (budget === lastUniformIterations) {
            return;
        }

        uniforms.set('uMaxIterations', budget);
        lastUniformIterations = budget;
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
        const taskRunner = runner;

        if (isDisposed || isReanchoring || taskRunner === null) {
            return;
        }

        reanchorIfDrifted();

        const anchor = anchorRef.current;
        const currentZoom = view.zoom;
        const fullBudget = maxIterationsForZoom(currentZoom);
        const budget = isInteracting ? interactiveBudgetFor(fullBudget) : fullBudget;
        const coveredByUpload =
            lastUpload !== null &&
            isSameViewWithinOctave(lastUpload, anchor, currentZoom) &&
            (lastUpload.escaped || lastUpload.maxIterations >= budget);

        if (coveredByUpload) {
            if (activeRequest !== null) {
                activeRequest = null;
                taskRunner.cancel();
            }

            applyIterationBudget(budget);

            return;
        }

        const coveredByActive =
            activeRequest !== null &&
            activeRequest.maxIterations >= budget &&
            isSameViewWithinOctave(activeRequest, anchor, currentZoom);

        if (coveredByActive) {
            return;
        }

        const request: OrbitRequest = {
            anchor,
            zoom: currentZoom,
            maxIterations: computeOrbitHeadroom(budget),
            budget,
        };

        activeRequest = request;
        taskRunner.request(request);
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

    function handleOrbitResult(orbit: ReferenceOrbit, task: OrbitRequest): void {
        if (isDisposed) {
            return;
        }

        activeRequest = null;
        uploadOrbit(orbit);
        applyIterationBudget(task.budget);
        uniforms.set('uRefLength', orbit.length);
        lastUpload = {
            anchor: task.anchor,
            zoom: task.zoom,
            maxIterations: task.maxIterations,
            escaped: orbit.length <= task.maxIterations,
        };
        scheduleSync();
    }

    function handleOrbitError(error: unknown, task: OrbitRequest): void {
        if (isDisposed) {
            return;
        }

        if (activeRequest === task) {
            activeRequest = null;
        }

        console.error('Reference orbit computation failed, keeping the previous orbit:', error);
    }

    function handleViewChange(): void {
        if (isDisposed || isReanchoring) {
            return;
        }

        isInteracting = true;

        const immediateBudget = interactiveBudgetFor(maxIterationsForZoom(view.zoom));

        if (lastUniformIterations === -1 || immediateBudget < lastUniformIterations) {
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

    runner = createLatestTaskRunner<OrbitRequest, ReferenceOrbit>({
        run: (task) => requestOrbit(task.anchor, task.zoom, task.maxIterations),
        onResult: handleOrbitResult,
        onError: handleOrbitError,
    });

    syncOrbit();
    const unsubscribe = view.subscribe(handleViewChange);

    return {
        dispose(): void {
            if (isDisposed) {
                return;
            }

            isDisposed = true;
            unsubscribe();
            runner?.dispose();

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
