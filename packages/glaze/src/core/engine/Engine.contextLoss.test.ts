// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { createMockWebGl2, installAnimationFrames } from '../../tests/webgl2Mock.ts';
import type { GlazeFault } from '../errors.ts';
import { Uniforms } from '../pipeline/Uniforms.ts';
import type { Clock } from '../time/Clock.ts';
import type { FrameInfo } from '../time/types.ts';
import { Engine } from './Engine.ts';

/** Default fault observation point for engines under test: contained faults are simply absorbed. */
const ignoreFault = (): void => {};

const DRAW_PIPELINE = {
    passes: [
        {
            id: 'draw',
            cadence: 'frame' as const,
            fragmentShader: 'uniform float uValue;',
            target: 'screen' as const,
        },
    ],
};

const SEEDED_PIPELINE = {
    resources: [{ id: 'state', width: 4, height: 4, wrap: 'repeat' as const }],
    passes: [
        {
            id: 'seed',
            cadence: 'init' as const,
            fragmentShader: 'uniform sampler2D uState;\nuniform float uSeedMarker;',
            reads: [{ uniform: 'uState', resource: 'state' }],
            target: { resource: 'state' },
        },
        {
            id: 'draw',
            cadence: 'frame' as const,
            fragmentShader: 'uniform sampler2D uState;',
            reads: [{ uniform: 'uState', resource: 'state' }],
            target: 'screen' as const,
        },
    ],
};

function createCanvas(gl: WebGL2RenderingContext) {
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
                right: 200,
                bottom: 100,
                width: 200,
                height: 100,
                toJSON: () => ({}),
            }),
        },
        setPointerCapture: { value: vi.fn<(pointerId: number) => void>() },
        hasPointerCapture: { value: vi.fn<(pointerId: number) => boolean>(() => true) },
        releasePointerCapture: { value: vi.fn<(pointerId: number) => void>() },
    });

    return canvas;
}

function createLossEngine(options: {
    pipeline?: typeof DRAW_PIPELINE | typeof SEEDED_PIPELINE;
    clock?: Clock | null;
    uniforms?: Uniforms;
    onContextLost?: () => void;
    onContextRestored?: () => void;
    onError?: (fault: GlazeFault) => void;
}) {
    const mock = createMockWebGl2();
    const canvas = createCanvas(mock.gl);
    const engine = new Engine({
        canvas,
        pipeline: options.pipeline ?? DRAW_PIPELINE,
        uniforms: options.uniforms ?? new Uniforms(),
        clock: options.clock ?? null,
        view: null,
        pointer: null,
        onContextLost: options.onContextLost,
        onContextRestored: options.onContextRestored,
        onError: options.onError ?? ignoreFault,
    });

    return { canvas, engine, mock };
}

function loseContext(canvas: HTMLCanvasElement): void {
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
}

function restoreContext(canvas: HTMLCanvasElement): void {
    canvas.dispatchEvent(new Event('webglcontextrestored'));
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('Engine context-loss episode (ADR 0003, wave 1)', () => {
    it('keeps identity, publication-relevant state, and pre-loss scheduling (C1/C6)', () => {
        const frames = installAnimationFrames();
        const onContextRestored = vi.fn<() => void>();
        const { canvas, engine } = createLossEngine({ onContextRestored });

        engine.start();

        loseContext(canvas);
        expect(engine.isContextLost).toBe(true);
        expect(frames.pendingCallbackCount).toBe(0);

        restoreContext(canvas);
        // Continuous presentation resumes: a frame was scheduled again without an explicit start().
        expect(engine.isContextLost).toBe(false);
        expect(frames.pendingCallbackCount).toBe(1);
        expect(onContextRestored).toHaveBeenCalledOnce();
        engine.dispose();
    });

    it('stays render-on-demand after a paused loss until explicit recovery (C6)', () => {
        const frames = installAnimationFrames();
        const { canvas, engine } = createLossEngine({
            uniforms: new Uniforms({ uValue: 0 }),
        });
        // No start(): the pre-loss state is paused render-on-demand.

        loseContext(canvas);
        restoreContext(canvas);

        // Never an unconditional start(): the paused scheduler stays stopped.
        expect(frames.pendingCallbackCount).toBe(0);
        expect(engine.isContextLost).toBe(false);

        // The Reseed is armed; an explicit start() resumes render-on-demand exactly once.
        engine.start();
        expect(frames.pendingCallbackCount).toBe(1);
        frames.runNext(0);
        expect(frames.pendingCallbackCount).toBe(0);
        engine.dispose();
    });

    it('reports a failed rebuild as the only context-loss fault and retries on explicit recovery (I3)', () => {
        const frames = installAnimationFrames();
        const onError = vi.fn<(fault: GlazeFault) => void>();
        const onContextRestored = vi.fn<() => void>();
        const { canvas, engine, mock } = createLossEngine({ onError, onContextRestored });

        engine.start();
        mock.faults.onNextCall('linkProgram', new Error('rebuild-boom'));

        loseContext(canvas);
        restoreContext(canvas);

        expect(onError).toHaveBeenCalledOnce();
        expect(onError.mock.calls[0]?.[0]).toMatchObject({ phase: 'context-loss' });
        // The restore event was consumed; the rebuild failure parks the Engine on the
        // `'context-loss'` fault with the runtime dead, not on a lost context.
        expect(engine.isContextLost).toBe(false);
        expect(onContextRestored).not.toHaveBeenCalled();
        expect(frames.pendingCallbackCount).toBe(0);

        // Explicit recovery via start() retries the failed restore.
        engine.start();
        expect(engine.isContextLost).toBe(false);
        expect(onContextRestored).toHaveBeenCalledOnce();
        expect(frames.pendingCallbackCount).toBe(1);
        engine.dispose();
    });

    it('retries a failed restore on the next webglcontextrestored event (I3)', () => {
        const frames = installAnimationFrames();
        const onError = vi.fn<(fault: GlazeFault) => void>();
        const { canvas, engine, mock } = createLossEngine({ onError });

        engine.start();
        mock.faults.onNextCall('linkProgram', new Error('rebuild-boom'));

        loseContext(canvas);
        restoreContext(canvas);
        expect(onError).toHaveBeenCalledOnce();

        restoreContext(canvas);
        expect(engine.isContextLost).toBe(false);
        // The consumed restore event retries only through explicit recovery.
        expect(frames.pendingCallbackCount).toBe(0);

        engine.start();
        expect(frames.pendingCallbackCount).toBe(1);
        expect(onError).toHaveBeenCalledOnce();
        engine.dispose();
    });

    it('reseeds by re-running the init pass on restoration (C4)', () => {
        const frames = installAnimationFrames();
        const { canvas, engine, mock } = createLossEngine({
            pipeline: SEEDED_PIPELINE,
            uniforms: new Uniforms({ uSeedMarker: 0 }),
        });

        engine.start();
        frames.runNext(0);
        const seedsBefore = mock.draws.filter((draw) => draw.shader.includes('uSeedMarker')).length;

        expect(seedsBefore).toBe(1);

        loseContext(canvas);
        restoreContext(canvas);
        frames.runNext(16);

        const seedsAfter = mock.draws.filter((draw) => draw.shader.includes('uSeedMarker')).length;

        expect(seedsAfter).toBe(seedsBefore + 1);
        engine.dispose();
    });

    it('spans the loss honestly: uFrameDelta covers the gap and frameIndex continues (C5)', () => {
        const frames = installAnimationFrames();
        const { canvas, engine } = createLossEngine({
            uniforms: new Uniforms({ uValue: 0 }),
        });
        const received: FrameInfo[] = [];

        engine.subscribeFrame((frame) => received.push(frame));
        engine.start();
        frames.runNext(1000);
        expect(received[0]).toMatchObject({ frameIndex: 0, deltaSeconds: 0 });

        loseContext(canvas);
        restoreContext(canvas);
        frames.runNext(5000);

        expect(received[1]).toMatchObject({ frameIndex: 1, deltaSeconds: 4 });
        engine.dispose();
    });

    it('re-uploads the last resource data written before or during the loss (C3/I4)', () => {
        installAnimationFrames();
        const { canvas, engine, mock } = createLossEngine({
            pipeline: {
                resources: [
                    {
                        id: 'data',
                        width: 2,
                        height: 2,
                        wrap: 'repeat',
                        format: 'rg32f',
                    } as unknown as { id: string; width: number; height: number; wrap: 'repeat' },
                ],
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: 'uniform sampler2D uData;',
                        reads: [{ uniform: 'uData', resource: 'data' }],
                        target: 'screen',
                    },
                ],
            },
        });

        engine.start();
        const duringLoss = new Float32Array(2 * 2 * 2).fill(5);

        loseContext(canvas);
        engine.uploadResource('data', duringLoss, 2, 2);
        restoreContext(canvas);

        const uploads = mock.textureUploads.filter((upload) => upload.width === 2);

        expect(uploads.at(-1)?.data).toEqual(duringLoss);
        engine.dispose();
    });

    it('keeps resetPipeline, invalidate, and start as loss-gated no-ops (I4)', () => {
        const frames = installAnimationFrames();
        const onContextLost = vi.fn<() => void>();
        const { canvas, engine } = createLossEngine({
            onContextLost,
            uniforms: new Uniforms({ uValue: 0 }),
        });

        engine.start();
        frames.runNext(0);

        loseContext(canvas);
        expect(() => engine.resetPipeline()).not.toThrow();
        expect(() => engine.invalidate()).not.toThrow();
        expect(() => engine.start()).not.toThrow();
        expect(frames.pendingCallbackCount).toBe(0);
        expect(onContextLost).toHaveBeenCalledOnce();

        // Loss is an event, not a fault: nothing was reported.
        engine.dispose();
    });

    it('ignores a restore event when the context was never lost', () => {
        const frames = installAnimationFrames();
        const onContextRestored = vi.fn<() => void>();
        const { canvas, engine } = createLossEngine({ onContextRestored });

        engine.start();

        restoreContext(canvas);

        expect(onContextRestored).not.toHaveBeenCalled();
        // Unchanged continuous presentation: exactly the frame already scheduled.
        expect(frames.pendingCallbackCount).toBe(1);
        engine.dispose();
    });
});
