// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { createMockWebGl2, installAnimationFrames, installCanvas } from './webgl2Mock.ts';
import type { PointerSimulation } from './webgl2Mock.ts';

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

function createTarget(): { canvas: HTMLCanvasElement; pointer: PointerSimulation } {
    const pointer = installCanvas(createMockWebGl2().gl).pointer;

    return { canvas: document.createElement('canvas'), pointer };
}

describe('mock WebGL2 fault injection', () => {
    it('throws a one-shot fault at the next named GL call and records the attempt', () => {
        const mock = createMockWebGl2();

        mock.faults.onNextCall('texImage2D');

        expect(() => mock.gl.texImage2D(0, 0, 0, 1, 1, 0, 0, 0, null)).toThrow(/Injected fault/u);
        expect(mock.calls.at(-1)).toMatchObject({ method: 'texImage2D' });
        expect(mock.textureUploads).toHaveLength(0);

        mock.gl.texImage2D(0, 0, 0, 1, 1, 0, 0, 0, null);
        expect(mock.textureUploads).toHaveLength(1);
    });

    it('throws a persistent fault at every call until cleared', () => {
        const mock = createMockWebGl2();

        mock.faults.onEveryCall('drawArrays', new Error('draw blew up'));

        expect(() => mock.gl.drawArrays(0, 0, 0)).toThrow('draw blew up');
        expect(() => mock.gl.drawArrays(0, 0, 0)).toThrow('draw blew up');

        mock.faults.clear();
        mock.gl.drawArrays(0, 0, 0);
        expect(mock.draws).toHaveLength(1);
    });

    it('records every GL invocation with its arguments', () => {
        const mock = createMockWebGl2();

        mock.gl.useProgram({ id: 1 });
        mock.gl.viewport(0, 0, 10, 20);

        expect(mock.calls.map((call) => call.method)).toEqual(['useProgram', 'viewport']);
        expect(mock.calls[1]?.args).toEqual([0, 0, 10, 20]);
    });
});

describe('mock animation frame control', () => {
    it('delivers pending callbacks in order and reports the queue size', () => {
        const frames = installAnimationFrames();
        const delivered: number[] = [];

        requestAnimationFrame((timestamp) => delivered.push(timestamp));
        requestAnimationFrame((timestamp) => delivered.push(timestamp));
        expect(frames.pendingCallbackCount).toBe(2);

        frames.runNext(16);
        frames.runNext(32);
        expect(delivered).toEqual([16, 32]);
        expect(frames.pendingCallbackCount).toBe(0);
    });

    it('throws when no callback is pending', () => {
        const frames = installAnimationFrames();

        expect(() => frames.runNext(0)).toThrow(/No animation frame/u);
    });

    it('throws a fault when a frame request is injected', () => {
        const frames = installAnimationFrames();

        frames.faults.onNextCall('requestAnimationFrame');

        expect(() => requestAnimationFrame(() => {})).toThrow(/Injected fault/u);
        expect(frames.pendingCallbackCount).toBe(0);
    });

    it('throws a fault at the next delivered callback instead of running it', () => {
        const frames = installAnimationFrames();
        const callback = vi.fn<FrameRequestCallback>(() => {});

        requestAnimationFrame(callback);
        frames.faults.onNextCall('requestAnimationFrame.callback');

        expect(() => frames.runNext(16)).toThrow(/Injected fault/u);
        expect(callback).not.toHaveBeenCalled();
        expect(frames.pendingCallbackCount).toBe(0);
    });

    it('drops cancelled callbacks', () => {
        const frames = installAnimationFrames();
        const handle = requestAnimationFrame(() => {});

        cancelAnimationFrame(handle);

        expect(frames.pendingCallbackCount).toBe(0);
    });
});

describe('mock canvas environment', () => {
    it('mounts the mock context and resizes through the observed rectangle', () => {
        const mock = createMockWebGl2();
        const harness = installCanvas(mock.gl, { width: 200, height: 100 });
        const canvas = document.createElement('canvas');

        expect(canvas.getContext('webgl2')).toBe(mock.gl);
        expect(canvas.getBoundingClientRect().width).toBe(200);

        harness.setRect(300, 150);
        expect(canvas.getBoundingClientRect().width).toBe(300);
    });

    it('throws a fault at ResizeObserver construction when injected', () => {
        const harness = installCanvas(createMockWebGl2().gl);

        harness.faults.onNextCall('ResizeObserver');

        expect(() => new ResizeObserver(() => {})).toThrow(/Injected fault/u);
    });

    it('throws a fault at observe when injected', () => {
        const harness = installCanvas(createMockWebGl2().gl);

        harness.faults.onNextCall('ResizeObserver.observe');
        const observer = new ResizeObserver(() => {});

        expect(() => observer.observe(document.createElement('canvas'))).toThrow(/Injected fault/u);
    });

    it('throws a fault at the next delivered ResizeObserver callback when injected', () => {
        const harness = installCanvas(createMockWebGl2().gl);
        const callback = vi.fn<ResizeObserverCallback>(() => {});
        const observer = new ResizeObserver(callback);

        observer.observe(document.createElement('canvas'));
        harness.faults.onNextCall('ResizeObserver.callback');

        expect(() => harness.triggerResize()).toThrow(/Injected fault/u);
        expect(callback).not.toHaveBeenCalled();

        harness.triggerResize();
        expect(callback).toHaveBeenCalledOnce();
    });

    it('delivers resize triggers to observed observers and stops after disconnect', () => {
        const harness = installCanvas(createMockWebGl2().gl);
        const deliveries: number[] = [];
        const observer = new ResizeObserver(() => deliveries.push(1));
        const [harnessObserver] = harness.observers;

        expect(harnessObserver?.isObserved()).toBe(false);

        observer.observe(document.createElement('canvas'));
        expect(harnessObserver?.isObserved()).toBe(true);
        expect(harnessObserver?.isDisconnected()).toBe(false);

        harness.triggerResize();
        expect(deliveries).toHaveLength(1);
        expect(harness.observers).toHaveLength(1);

        observer.disconnect();
        expect(harnessObserver?.isObserved()).toBe(false);
        expect(harnessObserver?.isDisconnected()).toBe(true);
        harness.triggerResize();
        expect(deliveries).toHaveLength(1);
    });

    it('stops delivering after unobserve and resumes observing after a new observe', () => {
        const harness = installCanvas(createMockWebGl2().gl);
        const deliveries: number[] = [];
        const observer = new ResizeObserver(() => deliveries.push(1));
        const canvas = document.createElement('canvas');

        observer.observe(canvas);
        const [harnessObserver] = harness.observers;

        observer.unobserve(canvas);
        expect(harnessObserver?.isObserved()).toBe(false);
        harness.triggerResize();
        expect(deliveries).toHaveLength(0);

        observer.disconnect();
        observer.observe(canvas);
        expect(harnessObserver?.isObserved()).toBe(true);
        expect(harnessObserver?.isDisconnected()).toBe(false);
        harness.triggerResize();
        expect(deliveries).toHaveLength(1);
    });
});

describe('mock pointer simulation', () => {
    it('dispatches pointer events with active-pointer defaults', () => {
        const { canvas, pointer } = createTarget();

        canvas.addEventListener('pointerdown', (event) => {
            expect(event.pointerId).toBe(1);
            expect(event.button).toBe(0);
            expect(event.isPrimary).toBe(true);
            expect(event.clientX).toBe(10);
            expect(event.clientY).toBe(20);
        });

        const dispatched = pointer.press(canvas, { clientX: 10, clientY: 20 });

        expect(dispatched.type).toBe('pointerdown');
    });

    it('dispatches the full pointer vocabulary', () => {
        const { canvas, pointer } = createTarget();
        const types: string[] = [];

        for (const type of [
            'pointermove',
            'pointerup',
            'pointercancel',
            'pointerleave',
            'lostpointercapture',
        ]) {
            canvas.addEventListener(type, (event) => types.push(event.type));
        }

        pointer.move(canvas, {});
        pointer.release(canvas, {});
        pointer.cancel(canvas, {});
        pointer.leave(canvas, {});
        pointer.loseCapture(canvas, 1);

        expect(types).toEqual([
            'pointermove',
            'pointerup',
            'pointercancel',
            'pointerleave',
            'lostpointercapture',
        ]);
    });

    it('forces button -1 on pointercancel', () => {
        const { canvas, pointer } = createTarget();

        canvas.addEventListener('pointercancel', (event) => {
            expect(event.button).toBe(-1);
        });

        pointer.cancel(canvas, { button: 0 });
    });

    it('dispatches cancelable wheel events', () => {
        const { canvas, pointer } = createTarget();

        canvas.addEventListener('wheel', (event) => {
            expect(event.deltaY).toBe(-100);
            expect(event.cancelable).toBe(true);
        });

        const dispatched = pointer.wheel(canvas, { deltaY: -100 });

        expect(dispatched.defaultPrevented).toBe(false);
    });

    it('tracks pointer capture on the canvas', () => {
        const { canvas } = createTarget();

        expect(canvas.hasPointerCapture(1)).toBe(false);
        canvas.setPointerCapture(1);
        expect(canvas.hasPointerCapture(1)).toBe(true);

        canvas.releasePointerCapture(1);
        expect(canvas.hasPointerCapture(1)).toBe(false);
    });

    it('drops capture when a lostpointercapture is simulated', () => {
        const { canvas } = createTarget();

        canvas.setPointerCapture(1);

        const pointer = installCanvas(createMockWebGl2().gl).pointer;

        pointer.loseCapture(canvas, 1);

        expect(canvas.hasPointerCapture(1)).toBe(false);
    });
});
