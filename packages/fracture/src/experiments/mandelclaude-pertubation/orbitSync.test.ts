import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { View } from '@repo/glaze/core/view/View';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { createOrbitSync } from './orbitSync.ts';
import {
    computeReferenceOrbit,
    createAnchor,
    maxIterationsForZoom,
    offsetAnchor,
} from './referenceOrbit.ts';
import type { Anchor, ReferenceOrbit } from './referenceOrbit.ts';

describe('createOrbitSync', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) =>
            setTimeout(() => cb(performance.now()), 16),
        );
        vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    it('coalesces rapid view updates into a single orbit sync per animation frame', () => {
        const view = new View({ center: { x: 0, y: 0 }, zoom: 0.75 });
        const uniforms = new Uniforms({ uMaxIterations: 160, uRefLength: 2 });
        const anchorRef: { current: Anchor } = { current: createAnchor(-0.5, 0) };
        const computeOrbit = vi.fn<typeof computeReferenceOrbit>(computeReferenceOrbit);
        const uploadOrbit = vi.fn<(orbit: ReferenceOrbit) => void>();

        const sync = createOrbitSync({
            view,
            anchorRef,
            uniforms,
            uploadOrbit,
            computeOrbit,
            offsetAnchor,
            maxIterationsForZoom,
        });

        // Initial sync runs immediately at creation.
        expect(computeOrbit).toHaveBeenCalledOnce();
        expect(uploadOrbit).toHaveBeenCalledOnce();

        // Burst of 10 zoom ticks within the same frame.
        for (let i = 0; i < 10; i++) {
            view.zoomAt(1.1, { x: 0.25, y: 0.1 });
        }

        // No synchronous recomputation or GPU upload during the burst.
        expect(computeOrbit).toHaveBeenCalledOnce();
        expect(uploadOrbit).toHaveBeenCalledOnce();

        // Advancing one animation frame coalesces the burst into one sync.
        vi.advanceTimersToNextFrame();

        expect(computeOrbit).toHaveBeenCalledTimes(2);
        expect(uploadOrbit).toHaveBeenCalledTimes(2);

        sync.dispose();
    });

    it('skips orbit recomputation and GPU upload when anchor and octave threshold (< 4) are within cache', () => {
        // Start at zoom 16 (fullMaxIterations = 400 = default interactiveMaxIterations) so
        // effectiveMaxIterations stays capped at 400 while zooming in within 4 octaves.
        const view = new View({ center: { x: 0, y: 0 }, zoom: 16 });
        const uniforms = new Uniforms({ uMaxIterations: 400, uRefLength: 2 });
        const anchorRef: { current: Anchor } = { current: createAnchor(-0.5, 0) };
        const computeOrbit = vi.fn<typeof computeReferenceOrbit>(computeReferenceOrbit);
        const uploadOrbit = vi.fn<(orbit: ReferenceOrbit) => void>();

        const sync = createOrbitSync({
            view,
            anchorRef,
            uniforms,
            uploadOrbit,
            computeOrbit,
            offsetAnchor,
            maxIterationsForZoom,
        });

        expect(computeOrbit).toHaveBeenCalledOnce();
        expect(uploadOrbit).toHaveBeenCalledOnce();

        // Zoom in by 2x (1 octave < 4) at center (0, 0) so no re-anchoring occurs.
        view.zoomAt(2, { x: 0, y: 0 });
        vi.advanceTimersByTime(16);

        expect(computeOrbit).toHaveBeenCalledOnce();
        expect(uploadOrbit).toHaveBeenCalledOnce();

        // Zoom in by another 16x (total 5 octaves >= 4) -> must recompute & upload.
        view.zoomAt(16, { x: 0, y: 0 });
        vi.advanceTimersByTime(16);

        expect(computeOrbit).toHaveBeenCalledTimes(2);
        expect(uploadOrbit).toHaveBeenCalledTimes(2);

        sync.dispose();
    });

    it('caps iterations during active zoom/pan and refines to full detail after settle delay', () => {
        // Deep zoom where full maxIterationsForZoom(1e20) is ~4146 >> interactiveMaxIterations (400).
        const deepZoom = 1e20;
        const fullBudget = maxIterationsForZoom(deepZoom);

        expect(fullBudget).toBeGreaterThan(400);

        const view = new View({ center: { x: 0, y: 0 }, zoom: deepZoom });
        const uniforms = new Uniforms({ uMaxIterations: 160, uRefLength: 2 });
        const anchorRef: { current: Anchor } = { current: createAnchor(-0.75, 0.1) };
        const computeOrbit = vi.fn<typeof computeReferenceOrbit>(computeReferenceOrbit);
        const uploadOrbit = vi.fn<(orbit: ReferenceOrbit) => void>();

        const sync = createOrbitSync({
            view,
            anchorRef,
            uniforms,
            uploadOrbit,
            computeOrbit,
            offsetAnchor,
            maxIterationsForZoom,
            interactiveMaxIterations: 400,
            settleDelayMs: 150,
        });

        // Initial mount renders at full detail.
        expect(uniforms.get('uMaxIterations')).toBe(fullBudget);
        expect(computeOrbit).toHaveBeenCalledOnce();

        // User starts zooming/panning: uMaxIterations is immediately capped to 400 synchronously.
        view.zoomAt(1.1, { x: 0, y: 0 });
        expect(uniforms.get('uMaxIterations')).toBe(400);

        // Frame runs during interaction: stays at 400, no recompute needed since cached orbit >= 400.
        vi.advanceTimersByTime(16);
        expect(uniforms.get('uMaxIterations')).toBe(400);
        expect(computeOrbit).toHaveBeenCalledOnce();

        // Before settleDelayMs elapses, still capped at 400.
        vi.advanceTimersByTime(100);
        expect(uniforms.get('uMaxIterations')).toBe(400);

        // After settleDelayMs + 1 frame, refines back to full budget for the new zoom.
        vi.advanceTimersByTime(60);
        vi.advanceTimersByTime(16);
        expect(uniforms.get('uMaxIterations')).toBe(maxIterationsForZoom(view.zoom));

        sync.dispose();
    });

    it('re-anchors consistently without triggering extra syncs and handles deep zoom bursts to 1e35', () => {
        const view = new View({ center: { x: 0, y: 0 }, zoom: 0.75, maxZoom: 1e35 });
        const uniforms = new Uniforms({ uMaxIterations: 160, uRefLength: 2 });
        const initialAnchor = createAnchor(-0.7436438870371587, 0.131825904205312);
        const anchorRef: { current: Anchor } = { current: initialAnchor };
        const computeOrbit = vi.fn<typeof computeReferenceOrbit>(computeReferenceOrbit);
        const uploadOrbit = vi.fn<(orbit: ReferenceOrbit) => void>();

        const sync = createOrbitSync({
            view,
            anchorRef,
            uniforms,
            uploadOrbit,
            computeOrbit,
            offsetAnchor,
            maxIterationsForZoom,
        });

        // Simulate rapid wheel bursts all the way from 0.75 to 1e35 (off-center cursor).
        for (let burst = 0; burst < 10; burst++) {
            for (let tick = 0; tick < 80; tick++) {
                view.zoomAt(1.12, { x: 0.3, y: -0.2 });
            }

            vi.advanceTimersByTime(16);
        }

        expect(view.zoom).toBe(1e35);
        expect(anchorRef.current).not.toBe(initialAnchor);
        // Re-anchoring kept view.center bounded (reset to 0,0 when drift > 0.25).
        expect(Math.hypot(view.center.x, view.center.y) * view.zoom).toBeLessThanOrEqual(0.25);
        expect(uniforms.get('uMaxIterations')).toBe(2500);

        // Settle and refine to full 1e35 budget.
        vi.advanceTimersByTime(200);
        expect(uniforms.get('uMaxIterations')).toBe(maxIterationsForZoom(1e35));

        const callsAfterSettle = computeOrbit.mock.calls.length;

        // Dispose cancels any pending work; subsequent view changes do nothing.
        sync.dispose();
        view.zoomAt(0.9, { x: 0, y: 0 });
        vi.advanceTimersByTime(200);
        expect(computeOrbit).toHaveBeenCalledTimes(callsAfterSettle);
    });

    it('scales the interactive budget with zoom at ~1.04e10 instead of dropping to 400', () => {
        const zoom = 1.04e10;
        const fullBudget = maxIterationsForZoom(zoom);
        const view = new View({ center: { x: 0, y: 0 }, zoom, maxZoom: 1e35 });
        const uniforms = new Uniforms({ uMaxIterations: 160, uRefLength: 2 });
        const anchorRef: { current: Anchor } = { current: createAnchor(-0.7436, 0.1318) };
        const computeOrbit = vi.fn<typeof computeReferenceOrbit>(computeReferenceOrbit);
        const uploadOrbit = vi.fn<(orbit: ReferenceOrbit) => void>();

        const sync = createOrbitSync({
            view,
            anchorRef,
            uniforms,
            uploadOrbit,
            computeOrbit,
            offsetAnchor,
            maxIterationsForZoom,
        });

        expect(uniforms.get('uMaxIterations')).toBe(fullBudget);

        view.zoomAt(1.1, { x: 0, y: 0 });
        const expectedInteractive = Math.floor(maxIterationsForZoom(view.zoom) * 0.7);

        expect(uniforms.get('uMaxIterations')).toBe(expectedInteractive);
        expect(uniforms.get('uMaxIterations')).toBeGreaterThan(400);

        vi.advanceTimersByTime(200);
        expect(uniforms.get('uMaxIterations')).toBe(maxIterationsForZoom(view.zoom));

        sync.dispose();
    });
});
