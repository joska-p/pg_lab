import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { View } from '@repo/glaze/core/view/View';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { createOrbitSync } from './orbitSync.ts';
import type { OrbitSyncHandle } from './orbitSync.ts';
import { computeOrbitHeadroom, createAnchor, maxIterationsForZoom } from './referenceOrbit.ts';
import type { Anchor, ReferenceOrbit } from './referenceOrbit.ts';

interface Deferred<T> {
    readonly promise: Promise<T>;
    readonly resolve: (value: T) => void;
    readonly reject: (error: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
    let resolvePromise: ((value: T) => void) | null = null;
    let rejectPromise: ((error: unknown) => void) | null = null;
    const promise = new Promise<T>((resolve, reject) => {
        resolvePromise = resolve;
        rejectPromise = reject;
    });

    return {
        promise,
        resolve(value: T): void {
            resolvePromise?.(value);
        },
        reject(error: unknown): void {
            rejectPromise?.(error);
        },
    };
}

interface OrbitCall {
    readonly anchor: Anchor;
    readonly zoom: number;
    readonly maxIterations: number;
    readonly deferred: Deferred<ReferenceOrbit>;
}

function createRequestOrbitMock() {
    const calls: OrbitCall[] = [];
    const requestOrbit = vi.fn<
        (anchor: Anchor, zoom: number, maxIterations: number) => Promise<ReferenceOrbit>
    >((anchor, zoom, maxIterations) => {
        const deferred = createDeferred<ReferenceOrbit>();

        calls.push({ anchor, zoom, maxIterations, deferred });

        return deferred.promise;
    });

    return { requestOrbit, calls };
}

function callAt(calls: readonly OrbitCall[], index: number): OrbitCall {
    const call = calls[index];

    if (!call) {
        throw new Error(`Expected an orbit request at index ${index}.`);
    }

    return call;
}

function orbitFor(call: OrbitCall): ReferenceOrbit {
    return { texels: new Float32Array(2), length: call.maxIterations + 1 };
}

async function flushMicrotasks(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
}

describe('createOrbitSync', () => {
    let sync: OrbitSyncHandle | null = null;

    beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
            setTimeout(() => callback(performance.now()), 16),
        );
        vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
    });

    afterEach(() => {
        sync?.dispose();
        sync = null;
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    it('coalesces rapid view changes to the latest request and discards stale worker results', async () => {
        const view = new View({ zoom: 0.75, maxZoom: 1e35 });
        const uniforms = new Uniforms({ uMaxIterations: 160, uRefLength: 2 });
        const anchorRef: { current: Anchor } = { current: createAnchor(-0.5, 0) };
        const uploadOrbit = vi.fn<(orbit: ReferenceOrbit) => void>();
        const { requestOrbit, calls } = createRequestOrbitMock();

        sync = createOrbitSync({ view, anchorRef, uniforms, uploadOrbit, requestOrbit });

        expect(calls).toHaveLength(1);
        const initialCall = callAt(calls, 0);

        for (let tick = 0; tick < 20; tick++) {
            view.zoomAt(1.2, { x: 0, y: 0 });
        }

        vi.advanceTimersToNextFrame();

        // The initial request is still in flight, so the latest pending request waits for it.
        expect(requestOrbit).toHaveBeenCalledOnce();

        initialCall.deferred.resolve(orbitFor(initialCall));
        await flushMicrotasks();

        expect(uploadOrbit).not.toHaveBeenCalled();
        expect(requestOrbit).toHaveBeenCalledTimes(2);

        const latestCall = callAt(calls, 1);

        expect(latestCall.zoom).toBe(view.zoom);

        latestCall.deferred.resolve(orbitFor(latestCall));
        await flushMicrotasks();

        expect(uploadOrbit).toHaveBeenCalledOnce();
        expect(uniforms.get('uRefLength')).toBe(latestCall.maxIterations + 1);
    });

    it('reuses orbit headroom instead of recomputing for each iteration-budget increase', async () => {
        const view = new View({ zoom: 1, maxZoom: 1e35 });
        const uniforms = new Uniforms({ uMaxIterations: 160, uRefLength: 2 });
        const anchorRef: { current: Anchor } = { current: createAnchor(-0.5, 0) };
        const uploadOrbit = vi.fn<(orbit: ReferenceOrbit) => void>();
        const { requestOrbit, calls } = createRequestOrbitMock();

        sync = createOrbitSync({ view, anchorRef, uniforms, uploadOrbit, requestOrbit });

        const initialCall = callAt(calls, 0);

        expect(initialCall.maxIterations).toBe(416);

        initialCall.deferred.resolve(orbitFor(initialCall));
        await flushMicrotasks();
        vi.advanceTimersToNextFrame();

        expect(uploadOrbit).toHaveBeenCalledOnce();
        expect(uniforms.get('uMaxIterations')).toBe(160);

        // Two octaves grow the budget from 160 to 280, still inside the headroom.
        view.zoomAt(4, { x: 0, y: 0 });
        vi.advanceTimersToNextFrame();
        await flushMicrotasks();

        expect(requestOrbit).toHaveBeenCalledOnce();
        expect(uniforms.get('uMaxIterations')).toBe(280);

        // Reaching the octave span still asks the worker for a fresh orbit.
        view.zoomAt(4, { x: 0, y: 0 });
        vi.advanceTimersToNextFrame();

        expect(requestOrbit).toHaveBeenCalledTimes(2);
        const nextCall = callAt(calls, 1);

        expect(nextCall.zoom).toBe(16);
        expect(nextCall.maxIterations).toBe(computeOrbitHeadroom(400));

        nextCall.deferred.resolve(orbitFor(nextCall));
        await flushMicrotasks();

        expect(uniforms.get('uMaxIterations')).toBe(400);
    });

    it('refreshes the full-quality orbit in the background after interaction settles', async () => {
        const deepZoom = 1e20;
        const view = new View({ zoom: deepZoom, maxZoom: 1e35 });
        const uniforms = new Uniforms({ uMaxIterations: 160, uRefLength: 2 });
        const anchorRef: { current: Anchor } = { current: createAnchor(-0.75, 0.1) };
        const uploadOrbit = vi.fn<(orbit: ReferenceOrbit) => void>();
        const { requestOrbit, calls } = createRequestOrbitMock();

        sync = createOrbitSync({ view, anchorRef, uniforms, uploadOrbit, requestOrbit });

        const initialCall = callAt(calls, 0);
        const initialFullBudget = maxIterationsForZoom(deepZoom);

        expect(initialCall.maxIterations).toBe(computeOrbitHeadroom(initialFullBudget));

        initialCall.deferred.resolve(orbitFor(initialCall));
        await flushMicrotasks();
        vi.advanceTimersToNextFrame();

        expect(uniforms.get('uMaxIterations')).toBe(initialFullBudget);

        view.zoomAt(16, { x: 0, y: 0 });
        const zoomedFullBudget = maxIterationsForZoom(view.zoom);
        const interactiveBudget = 2500;

        expect(uniforms.get('uMaxIterations')).toBe(interactiveBudget);

        vi.advanceTimersToNextFrame();

        expect(requestOrbit).toHaveBeenCalledTimes(2);
        const interactiveCall = callAt(calls, 1);

        expect(interactiveCall.maxIterations).toBe(computeOrbitHeadroom(interactiveBudget));

        interactiveCall.deferred.resolve(orbitFor(interactiveCall));
        await flushMicrotasks();
        vi.advanceTimersToNextFrame();

        expect(uploadOrbit).toHaveBeenCalledTimes(2);
        expect(uniforms.get('uMaxIterations')).toBe(interactiveBudget);

        vi.advanceTimersByTime(200);

        expect(requestOrbit).toHaveBeenCalledTimes(3);
        const settledCall = callAt(calls, 2);

        expect(settledCall.zoom).toBe(view.zoom);
        expect(settledCall.maxIterations).toBe(computeOrbitHeadroom(zoomedFullBudget));
        expect(uniforms.get('uMaxIterations')).toBe(interactiveBudget);

        settledCall.deferred.resolve(orbitFor(settledCall));
        await flushMicrotasks();

        expect(uploadOrbit).toHaveBeenCalledTimes(3);
        expect(uniforms.get('uMaxIterations')).toBe(zoomedFullBudget);
        expect(uniforms.get('uRefLength')).toBe(settledCall.maxIterations + 1);
    });

    it('surfaces worker errors safely and retries on the next view change', async () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
        const view = new View({ zoom: 1, maxZoom: 1e35 });
        const uniforms = new Uniforms({ uMaxIterations: 160, uRefLength: 2 });
        const anchorRef: { current: Anchor } = { current: createAnchor(-0.5, 0) };
        const uploadOrbit = vi.fn<(orbit: ReferenceOrbit) => void>();
        const { requestOrbit, calls } = createRequestOrbitMock();

        sync = createOrbitSync({ view, anchorRef, uniforms, uploadOrbit, requestOrbit });

        const failure = new Error('orbit failed');

        callAt(calls, 0).deferred.reject(failure);
        await flushMicrotasks();

        expect(uploadOrbit).not.toHaveBeenCalled();
        expect(consoleError).toHaveBeenCalledExactlyOnceWith(expect.any(String), failure);

        view.zoomAt(16, { x: 0, y: 0 });
        vi.advanceTimersToNextFrame();

        expect(requestOrbit).toHaveBeenCalledTimes(2);
        const retryCall = callAt(calls, 1);

        retryCall.deferred.resolve(orbitFor(retryCall));
        await flushMicrotasks();

        expect(uploadOrbit).toHaveBeenCalledOnce();
        expect(uniforms.get('uMaxIterations')).toBe(maxIterationsForZoom(view.zoom));
    });

    it('re-anchors on pan and requests a fresh orbit for the new anchor', async () => {
        const view = new View({ center: { x: 0, y: 0 }, zoom: 1, maxZoom: 1e35 });
        const uniforms = new Uniforms({ uMaxIterations: 160, uRefLength: 2 });
        const initialAnchor = createAnchor(-0.5, 0);
        const anchorRef: { current: Anchor } = { current: initialAnchor };
        const uploadOrbit = vi.fn<(orbit: ReferenceOrbit) => void>();
        const { requestOrbit, calls } = createRequestOrbitMock();

        sync = createOrbitSync({ view, anchorRef, uniforms, uploadOrbit, requestOrbit });

        const initialCall = callAt(calls, 0);

        view.panBy(0.5, 0);
        vi.advanceTimersToNextFrame();

        expect(anchorRef.current.x).not.toBe(initialAnchor.x);
        expect(anchorRef.current.y).toBe(initialAnchor.y);
        expect(view.center).toEqual({ x: 0, y: 0 });
        expect(requestOrbit).toHaveBeenCalledOnce();

        initialCall.deferred.resolve(orbitFor(initialCall));
        await flushMicrotasks();

        expect(uploadOrbit).not.toHaveBeenCalled();
        expect(requestOrbit).toHaveBeenCalledTimes(2);

        const pannedCall = callAt(calls, 1);

        expect(pannedCall.anchor.x).toBe(anchorRef.current.x);
        expect(pannedCall.anchor.y).toBe(anchorRef.current.y);

        pannedCall.deferred.resolve(orbitFor(pannedCall));
        await flushMicrotasks();

        expect(uploadOrbit).toHaveBeenCalledOnce();
    });

    it('ignores orbit results and view changes after disposal', async () => {
        const view = new View({ zoom: 1, maxZoom: 1e35 });
        const uniforms = new Uniforms({ uMaxIterations: 160, uRefLength: 2 });
        const anchorRef: { current: Anchor } = { current: createAnchor(-0.5, 0) };
        const uploadOrbit = vi.fn<(orbit: ReferenceOrbit) => void>();
        const { requestOrbit, calls } = createRequestOrbitMock();

        sync = createOrbitSync({ view, anchorRef, uniforms, uploadOrbit, requestOrbit });
        sync.dispose();

        const initialCall = callAt(calls, 0);

        initialCall.deferred.resolve(orbitFor(initialCall));
        await flushMicrotasks();

        view.zoomAt(100, { x: 0, y: 0 });
        vi.advanceTimersByTime(500);
        await flushMicrotasks();

        expect(requestOrbit).toHaveBeenCalledOnce();
        expect(uploadOrbit).not.toHaveBeenCalled();
    });
});
