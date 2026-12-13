// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { createMockWebGl2, installAnimationFrames } from '../../tests/webgl2Mock.ts';
import { Uniforms } from '../pipeline/Uniforms.ts';
import type { UniformValue } from '../pipeline/Uniforms.ts';
import { Pointer } from '../pointer/Pointer.ts';
import type { FrameInfo } from '../time/types.ts';
import { View } from '../view/View.ts';
import { Engine } from './Engine.ts';
import type { EngineOptions } from './Engine.ts';
import type { FrameContext } from './types.ts';

const FRAME_SHADER = `
    uniform float uValue;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uFrameDelta;
    uniform int uFrame;
    uniform vec2 uViewCenter;
    uniform float uViewZoom;
    uniform vec2 uPointerPosition;
    uniform vec2 uPointerPreviousPosition;
    uniform int uPointerPressed;
    uniform float uExperiment;
`;

function createCanvas(gl: WebGL2RenderingContext | null, rect: { width: number; height: number }) {
    const canvas = document.createElement('canvas');
    Object.defineProperties(canvas, {
        getContext: { value: vi.fn<() => WebGL2RenderingContext | null>(() => gl) },
        getBoundingClientRect: {
            configurable: true,
            value: () => ({
                x: 0,
                y: 0,
                left: 0,
                top: 0,
                right: rect.width,
                bottom: rect.height,
                width: rect.width,
                height: rect.height,
                toJSON: () => ({}),
            }),
        },
        setPointerCapture: { value: vi.fn<(pointerId: number) => void>() },
        hasPointerCapture: { value: vi.fn<(pointerId: number) => boolean>(() => true) },
        releasePointerCapture: { value: vi.fn<(pointerId: number) => void>() },
    });
    return canvas;
}

function createTestEngine(options: Partial<Omit<EngineOptions, 'canvas'>> = {}) {
    const mock = createMockWebGl2();
    const canvas = createCanvas(mock.gl, { width: 200, height: 100 });
    const engine = new Engine({
        canvas,
        pipeline: {
            passes: [
                { id: 'draw', cadence: 'frame', fragmentShader: FRAME_SHADER, target: 'screen' },
            ],
        },
        uniforms: new Uniforms(),
        clock: null,
        view: null,
        pointer: null,
        ...options,
    });
    return { canvas, engine, mock };
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('Engine', () => {
    it('fails loudly when WebGL2 is unavailable', () => {
        const canvas = createCanvas(null, { width: 10, height: 10 });

        expect(
            () =>
                new Engine({
                    canvas,
                    pipeline: { passes: [] },
                    uniforms: new Uniforms(),
                    clock: null,
                    view: null,
                    pointer: null,
                }),
        ).toThrow(/WebGL2/);
    });

    it('renders the controller snapshots and experiment uniforms for each frame', () => {
        vi.stubGlobal('devicePixelRatio', 2);
        const frames = installAnimationFrames();
        const view = new View({ center: { x: 1, y: 2 }, zoom: 3 });
        const pointer = new Pointer();
        const frameUniforms = vi.fn<(context: FrameContext) => Record<string, UniformValue>>(
            (context) => {
                expect(context).toMatchObject({
                    width: 400,
                    height: 200,
                    view: { center: { x: 1, y: 2 }, zoom: 3 },
                    pointer: {
                        position: { x: 0, y: 0 },
                        previousPosition: { x: 0, y: 0 },
                        pressed: false,
                    },
                });
                return { uExperiment: 42 };
            },
        );
        const frameListener = vi.fn<(frame: FrameInfo) => void>();
        const { canvas, engine, mock } = createTestEngine({
            view,
            pointer,
            uniforms: new Uniforms({ uValue: 7 }),
            frameUniforms,
        });
        engine.subscribeFrame(frameListener);

        expect(canvas.width).toBe(400);
        expect(canvas.height).toBe(200);
        engine.start();
        frames.runNext(100);

        expect(frameUniforms).toHaveBeenCalledTimes(1);
        expect(frameListener).toHaveBeenCalledWith({
            timestampMilliseconds: 100,
            deltaSeconds: 0,
            elapsedSeconds: 0,
            ticksDue: 0,
            frameIndex: 0,
        });
        expect(
            Object.fromEntries(mock.uniformUploads.map((item) => [item.name, item.values])),
        ).toMatchObject({
            uValue: [7],
            uResolution: [400, 200],
            uTime: [0],
            uFrameDelta: [0],
            uFrame: [0],
            uViewCenter: [1, 2],
            uViewZoom: [3],
            uPointerPosition: [0, 0],
            uPointerPreviousPosition: [0, 0],
            uPointerPressed: [0],
            uExperiment: [42],
        });

        engine.dispose();
        expect(frames.pendingCallbackCount).toBe(0);
        expect(frameListener).toHaveBeenCalledTimes(1);
    });

    it('routes canvas pointer input through the shared pointer and frame history', () => {
        const frames = installAnimationFrames();
        const pointer = new Pointer();
        const { canvas, engine, mock } = createTestEngine({ pointer });
        engine.start();
        frames.runNext(0);
        mock.uniformUploads.length = 0;

        canvas.dispatchEvent(
            new PointerEvent('pointerdown', {
                button: 0,
                pointerId: 1,
                clientX: 100,
                clientY: 50,
            }),
        );
        expect(pointer.pressed).toBe(true);
        expect(pointer.position).toEqual({ x: 0, y: 0 });
        expect(frames.pendingCallbackCount).toBe(1);
        frames.runNext(16);

        canvas.dispatchEvent(
            new PointerEvent('pointermove', {
                button: 0,
                pointerId: 1,
                clientX: 150,
                clientY: 25,
            }),
        );
        frames.runNext(32);
        expect(pointer.position).toEqual({ x: 1, y: 0.5 });
        expect(pointer.previousPosition).toEqual({ x: 1, y: 0.5 });
        expect(
            Object.fromEntries(mock.uniformUploads.map((item) => [item.name, item.values])),
        ).toMatchObject({
            uPointerPosition: [1, 0.5],
            uPointerPreviousPosition: [0, 0],
            uPointerPressed: [1],
        });

        canvas.dispatchEvent(
            new PointerEvent('pointerup', {
                button: 0,
                pointerId: 1,
                clientX: 150,
                clientY: 25,
            }),
        );
        expect(pointer.pressed).toBe(false);
        frames.runNext(48);
        expect(pointer.previousPosition).toEqual({ x: 1, y: 0.5 });
        expect(pointer.position).toEqual({ x: 1, y: 0.5 });

        engine.dispose();
    });

    it('binds wheel zoom and middle-button panning to a view', () => {
        installAnimationFrames();
        const view = new View();
        const { canvas, engine } = createTestEngine({ view });
        const unbind = engine.bindViewControls();
        engine.start();

        canvas.dispatchEvent(
            new WheelEvent('wheel', {
                deltaY: -100,
                clientX: 150,
                clientY: 50,
                bubbles: true,
                cancelable: true,
            }),
        );
        expect(view.zoom).toBeCloseTo(1.1);
        expect(view.center.x).toBeCloseTo(1 - 1 / 1.1);
        expect(view.center.y).toBeCloseTo(0);

        canvas.dispatchEvent(
            new PointerEvent('pointerdown', {
                button: 1,
                pointerId: 2,
                clientX: 100,
                clientY: 50,
            }),
        );
        canvas.dispatchEvent(
            new PointerEvent('pointermove', {
                button: 1,
                pointerId: 2,
                clientX: 150,
                clientY: 75,
            }),
        );
        expect(view.center.x).toBeCloseTo(1 - 2 / 1.1);
        expect(view.center.y).toBeCloseTo(0.5 / 1.1);

        canvas.dispatchEvent(
            new PointerEvent('pointerup', {
                button: 1,
                pointerId: 2,
                clientX: 150,
                clientY: 75,
            }),
        );
        canvas.dispatchEvent(
            new PointerEvent('pointermove', {
                button: 1,
                pointerId: 2,
                clientX: 190,
                clientY: 75,
            }),
        );
        expect(view.center.x).toBeCloseTo(1 - 2 / 1.1);

        unbind();
        canvas.dispatchEvent(
            new WheelEvent('wheel', {
                deltaY: -100,
                clientX: 150,
                clientY: 50,
                bubbles: true,
                cancelable: true,
            }),
        );
        expect(view.zoom).toBeCloseTo(1.1);

        engine.dispose();
    });

    it('leaves a view untouched when pan and zoom are both disabled', () => {
        installAnimationFrames();
        const view = new View({ center: { x: 1, y: 2 }, zoom: 3 });
        const { canvas, engine } = createTestEngine({ view });
        const unbind = engine.bindViewControls({ enablePan: false, enableZoom: false });

        canvas.dispatchEvent(
            new WheelEvent('wheel', {
                deltaY: -100,
                clientX: 150,
                clientY: 50,
                bubbles: true,
                cancelable: true,
            }),
        );
        canvas.dispatchEvent(
            new PointerEvent('pointerdown', {
                button: 1,
                pointerId: 3,
                clientX: 100,
                clientY: 50,
            }),
        );
        canvas.dispatchEvent(
            new PointerEvent('pointermove', {
                button: 1,
                pointerId: 3,
                clientX: 150,
                clientY: 75,
            }),
        );

        expect(view.center).toEqual({ x: 1, y: 2 });
        expect(view.zoom).toBe(3);
        expect(unbind).not.toThrow();
        engine.dispose();
    });

    it('releases active pan capture on unbind and disposal', () => {
        const view = new View();
        const { canvas, engine } = createTestEngine({ view });
        const releasePointerCapture = vi.spyOn(canvas, 'releasePointerCapture');
        const unbind = engine.bindViewControls({ enableZoom: false });
        canvas.dispatchEvent(
            new PointerEvent('pointerdown', { button: 1, pointerId: 9, clientX: 10, clientY: 10 }),
        );

        unbind();
        expect(releasePointerCapture).toHaveBeenCalledWith(9);
        canvas.dispatchEvent(
            new PointerEvent('pointermove', { button: 1, pointerId: 9, clientX: 30, clientY: 30 }),
        );
        expect(view.center).toEqual({ x: 0, y: 0 });

        engine.bindViewControls({ enableZoom: false });
        canvas.dispatchEvent(
            new PointerEvent('pointerdown', {
                button: 1,
                pointerId: 10,
                clientX: 10,
                clientY: 10,
            }),
        );
        engine.dispose();
        expect(releasePointerCapture).toHaveBeenCalledWith(10);
    });

    it('rejects camera binding when the engine has no view', () => {
        const { engine } = createTestEngine();

        expect(() => engine.bindViewControls()).toThrow(/without a View/);
        engine.dispose();
        expect(() => engine.bindViewControls()).not.toThrow();
    });

    it.each([
        { zoomFactor: 1 },
        { zoomFactor: 0.5 },
        { zoomFactor: Number.NaN },
        { zoomFactor: Number.POSITIVE_INFINITY },
        { panButton: 0.5 },
        { panButton: -1 },
        { panButton: Number.NaN },
    ])('rejects invalid camera binding configuration: %j', (options) => {
        const { engine } = createTestEngine({ view: new View() });

        expect(() => engine.bindViewControls(options)).toThrow(RangeError);
        engine.dispose();
    });

    it('rejects panButton 0 at binding only when a pointer controller is bound', () => {
        const withPointer = createTestEngine({ view: new View(), pointer: new Pointer() });
        expect(() =>
            withPointer.engine.bindViewControls({ enableZoom: false, panButton: 0 }),
        ).toThrow(/panButton/);
        withPointer.engine.dispose();

        const withoutPointer = createTestEngine({ view: new View() });
        expect(() =>
            withoutPointer.engine.bindViewControls({ enableZoom: false, panButton: 0 }),
        ).not.toThrow();
        withoutPointer.engine.dispose();
    });

    it('resizes the drawing buffer from the CSS rectangle and device pixel ratio', () => {
        vi.stubGlobal('devicePixelRatio', 2);
        const frames = installAnimationFrames();
        const rect = { width: 200, height: 100 };
        const mock = createMockWebGl2();
        const canvas = createCanvas(mock.gl, rect);
        const engine = new Engine({
            canvas,
            pipeline: { passes: [] },
            uniforms: new Uniforms(),
            clock: null,
            view: null,
            pointer: null,
        });

        rect.width = 300;
        rect.height = 150;
        engine.resize();
        expect(canvas.width).toBe(600);
        expect(canvas.height).toBe(300);

        engine.resize();
        expect(canvas.width).toBe(600);
        expect(canvas.height).toBe(300);
        expect(frames.pendingCallbackCount).toBe(0);

        engine.start();
        expect(frames.pendingCallbackCount).toBe(1);
        engine.dispose();
        expect(frames.pendingCallbackCount).toBe(0);
    });

    it('stops delivering frames after a frame listener unsubscribes', () => {
        const frames = installAnimationFrames();
        const frameListener = vi.fn<(frame: FrameInfo) => void>();
        const { engine } = createTestEngine();
        const unsubscribe = engine.subscribeFrame(frameListener);

        engine.start();
        frames.runNext(100);
        expect(frameListener).toHaveBeenCalledTimes(1);

        unsubscribe();
        engine.invalidate();
        frames.runNext(116);
        expect(frameListener).toHaveBeenCalledTimes(1);

        engine.dispose();
    });

    it('renders on demand when a bound view changes', () => {
        const frames = installAnimationFrames();
        const view = new View();
        const frameListener = vi.fn<(frame: FrameInfo) => void>();
        const { engine } = createTestEngine({ view });
        engine.subscribeFrame(frameListener);

        engine.start();
        frames.runNext(100);
        expect(frameListener).toHaveBeenCalledTimes(1);
        expect(frames.pendingCallbackCount).toBe(0);

        view.zoomAt(2, { x: 0.5, y: 0.5 });
        expect(frames.pendingCallbackCount).toBe(1);
        frames.runNext(116);
        expect(frameListener).toHaveBeenCalledTimes(2);

        engine.dispose();
    });

    it('rearms initialization passes without resetting presentation history or controllers', () => {
        const frames = installAnimationFrames();
        const view = new View({ zoom: 2 });
        const { engine, mock } = createTestEngine({
            view,
            pipeline: {
                passes: [
                    { id: 'seed', cadence: 'init', fragmentShader: '', target: 'screen' },
                    { id: 'draw', cadence: 'frame', fragmentShader: '', target: 'screen' },
                ],
            },
        });
        const frameListener = vi.fn<(frame: FrameInfo) => void>();
        engine.subscribeFrame(frameListener);
        engine.start();
        frames.runNext(0);
        expect(mock.draws).toHaveLength(2);

        engine.resetPipeline();
        expect(frames.pendingCallbackCount).toBe(1);
        frames.runNext(16);

        expect(mock.draws).toHaveLength(4);
        expect(frameListener.mock.calls.map(([frame]) => frame.frameIndex)).toEqual([0, 1]);
        expect(view.zoom).toBe(2);
        engine.dispose();
    });

    it('ignores lifecycle operations after disposal and clears frame listeners', () => {
        const frames = installAnimationFrames();
        const frameListener = vi.fn<(frame: FrameInfo) => void>();
        const { engine, mock } = createTestEngine();
        engine.subscribeFrame(frameListener);
        engine.start();
        engine.dispose();

        engine.start();
        engine.invalidate();
        engine.resize();
        engine.resetPipeline();
        engine.uploadResource('missing', new Float32Array(), 0, 0);

        expect(frames.pendingCallbackCount).toBe(0);
        expect(frameListener).not.toHaveBeenCalled();
        expect(mock.draws).toHaveLength(0);
    });
});

describe('Engine fault contract (#23)', () => {
    it('reports a frame fault once with phase frame, faults, and recovers only via invalidate', () => {
        const frames = installAnimationFrames();
        const onError = vi.fn<(error: Error) => void>();
        let fail = true;
        const { engine } = createTestEngine({
            onError,
            frameUniforms: () => {
                if (fail) {
                    throw new Error('uniforms-boom');
                }
                return {};
            },
        });
        const listener = vi.fn<(frame: FrameInfo) => void>();
        engine.subscribeFrame(listener);
        engine.start();
        frames.runNext(0);
        expect(onError).toHaveBeenCalledTimes(1);
        expect(onError.mock.calls[0]?.[0]).toMatchObject({ phase: 'frame' });
        expect(listener).not.toHaveBeenCalled();
        expect(frames.pendingCallbackCount).toBe(0);
        fail = false;
        engine.invalidate();
        frames.runNext(16);
        expect(listener).toHaveBeenCalledTimes(1);
        expect(listener.mock.calls[0]?.[0].frameIndex).toBe(0);
        engine.dispose();
    });

    it('does not advance pointer history when pipeline rendering fails', () => {
        const frames = installAnimationFrames();
        const onError = vi.fn<(error: Error) => void>();
        const pointer = new Pointer();
        const { engine, mock } = createTestEngine({ pointer, onError });
        engine.start();
        frames.runNext(0);
        pointer.move({ x: 3, y: 4 });
        mock.faults.onNextCall('bindVertexArray');
        frames.runNext(16);
        expect(onError).toHaveBeenCalledTimes(1);
        expect(pointer.previousPosition).toEqual({ x: 0, y: 0 });
        engine.dispose();
    });

    it('runs all frame listeners despite failures and aggregates them into one frame fault', () => {
        const frames = installAnimationFrames();
        const onError = vi.fn<(error: Error) => void>();
        const { engine } = createTestEngine({ onError });
        const calls: string[] = [];
        engine.subscribeFrame(() => {
            calls.push('a');
            throw new Error('a-boom');
        });
        engine.subscribeFrame(() => {
            calls.push('b');
            throw new Error('b-boom');
        });
        engine.subscribeFrame(() => calls.push('c'));
        engine.start();
        frames.runNext(0);
        expect(calls).toEqual(['a', 'b', 'c']);
        expect(onError).toHaveBeenCalledTimes(1);
        const fault = onError.mock.calls[0]?.[0] as unknown as { phase: string; cause: unknown };
        expect(fault.phase).toBe('frame');
        expect(fault.cause).toBeInstanceOf(AggregateError);
        engine.dispose();
    });

    it('propagates a throwing onError without recursion and leaves the engine faulted', () => {
        const frames = installAnimationFrames();
        const handlerError = new Error('handler-boom');
        const onError = vi.fn<(error: Error) => void>(() => {
            throw handlerError;
        });
        const { engine } = createTestEngine({
            onError,
            frameUniforms: () => {
                throw new Error('frame-boom');
            },
        });
        engine.start();
        expect(() => frames.runNext(0)).toThrow(handlerError);
        expect(onError).toHaveBeenCalledTimes(1);
        expect(frames.pendingCallbackCount).toBe(0);
        engine.dispose();
    });

    it('propagates frame faults when no onError handler is supplied', () => {
        const frames = installAnimationFrames();
        const { engine } = createTestEngine({
            frameUniforms: () => {
                throw new Error('frame-boom');
            },
        });
        engine.start();
        expect(() => frames.runNext(0)).toThrow(/frame-boom/);
        expect(frames.pendingCallbackCount).toBe(0);
        engine.dispose();
    });

    it('makes post-disposal subscriptions no-ops', () => {
        const frames = installAnimationFrames();
        const { engine } = createTestEngine();
        engine.dispose();
        const listener = vi.fn<(frame: FrameInfo) => void>();
        const unsubscribe = engine.subscribeFrame(listener);
        expect(() => unsubscribe()).not.toThrow();
        engine.start();
        expect(frames.pendingCallbackCount).toBe(0);
        expect(listener).not.toHaveBeenCalled();
    });

    it('rolls back setup atomically when a controller binding fails', () => {
        const view = new View();
        vi.spyOn(view, 'subscribe').mockImplementation(() => {
            throw new Error('bind-boom');
        });
        const mock = createMockWebGl2();
        const canvas = createCanvas(mock.gl, { width: 200, height: 100 });
        let caught: unknown;
        try {
            new Engine({
                canvas,
                pipeline: { passes: [] },
                uniforms: new Uniforms(),
                clock: null,
                view,
                pointer: null,
            });
        } catch (error) {
            caught = error;
        }
        expect(caught).toMatchObject({ phase: 'setup' });
        expect(mock.calls.some((c) => c.method === 'deleteVertexArray')).toBe(true);
    });

    it('reports context loss once, then refuses invalidate/start recovery', () => {
        const frames = installAnimationFrames();
        const onError = vi.fn<(error: Error) => void>();
        const { canvas, engine } = createTestEngine({ onError });
        const listener = vi.fn<(frame: FrameInfo) => void>();
        engine.subscribeFrame(listener);
        engine.start();
        frames.runNext(0);
        expect(listener).toHaveBeenCalledTimes(1);
        const loss = new Event('webglcontextlost', { cancelable: true });
        canvas.dispatchEvent(loss);
        expect(loss.defaultPrevented).toBe(true);
        expect(onError).toHaveBeenCalledTimes(1);
        expect(onError.mock.calls[0]?.[0]).toMatchObject({ phase: 'context-loss' });
        engine.invalidate();
        engine.start();
        expect(frames.pendingCallbackCount).toBe(0);
        canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
        expect(onError).toHaveBeenCalledTimes(1);
        engine.dispose();
    });

    it('freezes frame context snapshots passed to frameUniforms', () => {
        const frames = installAnimationFrames();
        const view = new View({ center: { x: 1, y: 2 }, zoom: 3 });
        const pointer = new Pointer();
        let frozen = false;
        const { engine } = createTestEngine({
            view,
            pointer,
            frameUniforms: (context) => {
                frozen =
                    Object.isFrozen(context) &&
                    Object.isFrozen(context.view) &&
                    Object.isFrozen(context.view?.center) &&
                    Object.isFrozen(context.pointer) &&
                    Object.isFrozen(context.pointer?.position);
                return {};
            },
        });
        engine.start();
        frames.runNext(0);
        expect(frozen).toBe(true);
        engine.dispose();
    });
});

describe('Engine resize fault (#23)', () => {
    it('reports resize failures with phase resize and faults the engine', () => {
        const frames = installAnimationFrames();
        const onError = vi.fn<(error: Error) => void>();
        const { canvas, engine } = createTestEngine({ onError });
        engine.start();
        frames.runNext(0);
        vi.spyOn(canvas, 'getBoundingClientRect').mockImplementation(() => {
            throw new Error('rect-boom');
        });
        engine.resize();
        expect(onError).toHaveBeenCalledTimes(1);
        expect(onError.mock.calls[0]?.[0]).toMatchObject({ phase: 'resize' });
        expect(frames.pendingCallbackCount).toBe(0);
        engine.dispose();
    });
});
