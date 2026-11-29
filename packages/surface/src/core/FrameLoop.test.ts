import { describe, expect, it, vi } from 'vite-plus/test';

import { FrameLoop } from './FrameLoop';

function createHarness(step: (time: number, delta: number) => void = () => {}) {
    let nowMs = 0;
    const scheduled: Array<(time: number) => void> = [];
    let cancellations = 0;

    const loop = new FrameLoop(step, {
        now: () => nowMs / 1000,
        schedule: (callback) => {
            scheduled.push(callback);

            return () => {
                cancellations++;
            };
        },
    });

    return {
        loop,
        scheduled,
        get cancellations() {
            return cancellations;
        },
        setNowMs(value: number) {
            nowMs = value;
        },
    };
}

describe('FrameLoop', () => {
    it('stays idle until the first subscriber and stops after the last one leaves', () => {
        const harness = createHarness();
        const { loop, scheduled } = harness;

        expect(loop.isRunning).toBe(false);
        expect(scheduled).toHaveLength(0);

        const unsubscribe = loop.subscribe(() => {});
        expect(loop.isRunning).toBe(true);
        expect(scheduled).toHaveLength(1);

        unsubscribe();
        expect(loop.isRunning).toBe(false);
        expect(harness.cancellations).toBe(1);
    });

    it('runs the first step synchronously on subscription', () => {
        const step = vi.fn();
        const { loop } = createHarness(step);

        const unsubscribe = loop.subscribe(() => {});

        expect(step).toHaveBeenCalledTimes(1);
        expect(step).toHaveBeenCalledWith(0, 0);

        unsubscribe();
    });

    it('converts milliseconds to seconds and clamps negative deltas to zero', () => {
        const step = vi.fn();
        const harness = createHarness(step);
        const { loop, scheduled } = harness;

        const unsubscribe = loop.subscribe(() => {});
        harness.setNowMs(32);
        scheduled[0]?.(32);
        expect(step).toHaveBeenLastCalledWith(0.032, 0.032);

        harness.setNowMs(16);
        scheduled[1]?.(16);
        expect(step).toHaveBeenLastCalledWith(0.016, 0);

        unsubscribe();
    });

    it('runs subscribers over a snapshot taken at frame entry', () => {
        const { loop } = createHarness();
        const calls: string[] = [];
        let unsubscribeSecond: () => void = () => {};

        const unsubscribeFirst = loop.subscribe(() => {
            calls.push('first');
            unsubscribeSecond();
        });
        unsubscribeSecond = loop.subscribe(() => {
            calls.push('second');
        });

        loop.runFrameSubscribers();
        expect(calls).toEqual(['first', 'second']);

        loop.runFrameSubscribers();
        expect(calls).toEqual(['first', 'second', 'first']);

        unsubscribeFirst();
        unsubscribeSecond();
    });

    it('keeps the animation chain alive when a step throws', () => {
        let stepCount = 0;
        const { loop, scheduled } = createHarness(() => {
            stepCount++;
            if (stepCount === 2) {
                throw new Error('boom');
            }
        });

        const unsubscribe = loop.subscribe(() => {});
        expect(stepCount).toBe(1);
        expect(scheduled).toHaveLength(1);

        const next = scheduled[0];
        if (!next) {
            throw new Error('missing scheduled frame');
        }
        expect(() => next(16)).toThrow('boom');

        // The next frame was linked before the throwing step ran.
        expect(scheduled).toHaveLength(2);
        expect(() => scheduled[1]?.(32)).not.toThrow();
        expect(scheduled).toHaveLength(3);

        unsubscribe();
    });
});
