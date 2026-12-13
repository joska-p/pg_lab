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
        const { canvas, engine } = createTestEngine();
        const unbind = engine.bindViewControls(view);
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
        const { canvas, engine } = createTestEngine();
        const unbind = engine.bindViewControls(view, { enablePan: false, enableZoom: false });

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
        engine.reset();
        engine.uploadResource('missing', new Float32Array(), 0, 0);

        expect(frames.pendingCallbackCount).toBe(0);
        expect(frameListener).not.toHaveBeenCalled();
        expect(mock.draws).toHaveLength(0);
    });
});
