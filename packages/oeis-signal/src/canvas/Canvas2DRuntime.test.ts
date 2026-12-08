import { describe, expect, it } from 'vite-plus/test';

import { Canvas2DRuntime } from './Canvas2DRuntime';

interface Setup {
    runtime: Canvas2DRuntime;
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    calls: string[];
    scheduled: ((time: number) => void)[];
    setRect: (width: number, height: number) => void;
    cancels: () => number;
    nextFrame: (time: number) => void;
}

function setup(): Setup {
    let rect = { width: 100, height: 50 };
    const calls: string[] = [];
    const scheduled: ((time: number) => void)[] = [];
    let cancelCount = 0;

    const ctx = {
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        fillStyle: '',
        save: () => calls.push('save'),
        restore: () => calls.push('restore'),
        setTransform: (...args: number[]) => calls.push(`setTransform:${args.join(',')}`),
        clearRect: (...args: number[]) => calls.push(`clearRect:${args.join(',')}`),
        fillRect: (...args: number[]) => calls.push(`fillRect:${args.join(',')}`),
    } as unknown as CanvasRenderingContext2D;

    const canvas = {
        width: 0,
        height: 0,
        getBoundingClientRect: () => rect,
        getContext: () => ctx,
    } as unknown as HTMLCanvasElement;

    const runtime = new Canvas2DRuntime(canvas, {
        dpr: 2,
        schedule: (callback) => {
            scheduled.push(callback);
            return () => {
                cancelCount += 1;
            };
        },
    });

    return {
        runtime,
        canvas,
        ctx,
        calls,
        scheduled,
        setRect: (width, height) => {
            rect = { width, height };
        },
        cancels: () => cancelCount,
        nextFrame: (time) => {
            scheduled[scheduled.length - 1]?.(time);
        },
    };
}

describe('Canvas2DRuntime', () => {
    it('measures the canvas and applies the device-pixel transform on creation', () => {
        const { runtime, canvas, calls } = setup();

        expect(runtime.width).toBe(100);
        expect(runtime.height).toBe(50);
        expect(runtime.dpr).toBe(2);
        expect(canvas.width).toBe(200);
        expect(canvas.height).toBe(100);
        expect(calls).toContain('setTransform:2,0,0,2,0,0');
    });

    it('runs subscribers on each scheduled frame', () => {
        const { runtime, scheduled, nextFrame } = setup();
        const frames: number[] = [];
        let count = 0;

        runtime.onFrame(() => frames.push((count += 1)));
        expect(scheduled).toHaveLength(1);

        nextFrame(1000);
        nextFrame(1016);

        expect(frames).toEqual([1, 2]);
    });

    it('re-measures and re-applies the transform after a resize', () => {
        const { runtime, canvas, calls, setRect, nextFrame } = setup();
        const transforms = () => calls.filter((call) => call === 'setTransform:2,0,0,2,0,0').length;

        runtime.onFrame(() => {});
        expect(transforms()).toBe(1);

        setRect(50.5, 25.5);
        nextFrame(1000);

        expect(runtime.width).toBe(50.5);
        expect(runtime.height).toBe(25.5);
        expect(canvas.width).toBe(101);
        expect(canvas.height).toBe(51);
        expect(transforms()).toBe(2);
    });

    it('stops the loop when the last subscriber leaves', () => {
        const { runtime, cancels, nextFrame } = setup();
        const frames: number[] = [];

        const unsubscribe = runtime.onFrame(() => frames.push(1));
        unsubscribe();
        nextFrame(1000);

        expect(cancels()).toBe(1);
        expect(frames).toEqual([]);
    });

    it('clears the whole backing store regardless of the current state', () => {
        const { runtime, ctx, calls } = setup();

        ctx.globalAlpha = 0.25;
        ctx.globalCompositeOperation = 'multiply';
        runtime.clear('black');

        expect(calls).toContain('setTransform:1,0,0,1,0,0');
        expect(calls).toContain('fillRect:0,0,200,100');
        expect(ctx.globalAlpha).toBe(1);
        expect(ctx.globalCompositeOperation).toBe('source-over');
        expect(ctx.fillStyle).toBe('black');

        calls.length = 0;
        runtime.clear();
        expect(calls).toContain('clearRect:0,0,200,100');
    });

    it('stops scheduling once destroyed', () => {
        const { runtime, scheduled, cancels } = setup();

        runtime.onFrame(() => {});
        runtime.destroy();
        runtime.onFrame(() => {});

        expect(cancels()).toBe(1);
        expect(scheduled).toHaveLength(1);
    });
});
