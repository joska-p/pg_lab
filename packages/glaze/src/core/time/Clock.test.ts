import { describe, expect, it, vi } from 'vite-plus/test';

import { Clock } from './Clock.ts';

describe('Clock', () => {
    it('normalizes invalid construction options to usable defaults', () => {
        const clock = new Clock({ tickIntervalSeconds: Number.NaN, speed: -1 });

        expect(clock.tickIntervalSeconds).toBeCloseTo(1 / 60);
        expect(clock.speed).toBe(1);
        expect(clock.isPaused).toBe(false);
        expect(clock.isRunning).toBe(true);
        expect(clock.elapsedSeconds).toBe(0);
        expect(clock.tickCount).toBe(0);
    });

    it('accumulates fractional intervals and converts elapsed time into ticks', () => {
        const clock = new Clock({ tickIntervalSeconds: 0.1 });

        expect(clock.advance(0)).toEqual({ ticksDue: 0, elapsedSeconds: 0, tickCount: 0 });
        expect(clock.advance(150)).toEqual({
            ticksDue: 1,
            elapsedSeconds: 0.15,
            tickCount: 1,
        });
        expect(clock.advance(250)).toEqual({
            ticksDue: 1,
            elapsedSeconds: 0.25,
            tickCount: 2,
        });
    });

    it('scales elapsed time by speed and caps catch-up work per frame', () => {
        const clock = new Clock({ tickIntervalSeconds: 0.01, speed: 2 });

        clock.advance(0);
        const step = clock.advance(100);

        expect(step.ticksDue).toBe(8);
        expect(step.elapsedSeconds).toBeCloseTo(0.2);
        expect(step.tickCount).toBe(8);
        expect(clock.hasPendingSteps).toBe(false);

        const nextStep = clock.advance(100);

        expect(nextStep.ticksDue).toBe(0);
        expect(nextStep.elapsedSeconds).toBeCloseTo(0.2);

        const recoveryStep = clock.advance(105);

        expect(recoveryStep.ticksDue).toBe(1);
        expect(recoveryStep.elapsedSeconds).toBeCloseTo(0.21);
    });

    it('preserves the fractional remainder when scheduled overflow discards whole ticks', () => {
        // 0.125 s and the timestamps below are exact in binary floating point,
        // so the expectations do not depend on decimal rounding at boundaries.
        const clock = new Clock({ tickIntervalSeconds: 0.125 });

        clock.advance(0);
        const overflow = clock.advance(1_187.5);

        // Nine scheduled ticks are due but the cap delivers eight; the discarded
        // whole tick does not take the 0.0625 s fractional remainder with it.
        expect(overflow.ticksDue).toBe(8);
        expect(overflow.tickCount).toBe(8);
        expect(overflow.elapsedSeconds).toBeCloseTo(1.1875);
        expect(clock.advance(1_250).ticksDue).toBe(1);
        expect(clock.tickCount).toBe(9);
    });

    it('delivers manual steps first within the cap and keeps the remainder queued while running', () => {
        const clock = new Clock({ tickIntervalSeconds: 0.125 });

        clock.advance(0);
        clock.step(10);
        const first = clock.advance(1_187.5);

        // Manual work fills the whole eight-tick frame: the nine scheduled ticks
        // are discarded (fraction preserved), two manual ticks stay queued.
        expect(first.ticksDue).toBe(8);
        expect(first.tickCount).toBe(8);
        expect(clock.hasPendingSteps).toBe(true);

        const second = clock.advance(1_250);

        expect(second.ticksDue).toBe(3);
        expect(second.tickCount).toBe(11);
        expect(clock.hasPendingSteps).toBe(false);
    });

    it('ignores backwards timestamps without mutating time, tick count, or the manual queue', () => {
        const clock = new Clock({ tickIntervalSeconds: 0.1 });

        clock.advance(1_000);
        clock.step(2);
        expect(clock.advance(500)).toEqual({ ticksDue: 0, elapsedSeconds: 0, tickCount: 0 });
        expect(clock.hasPendingSteps).toBe(true);

        // The delta is still measured from 1000 ms: the backwards call above
        // neither moved the previous timestamp nor consumed the manual steps.
        const recovered = clock.advance(1_100);

        expect(recovered.elapsedSeconds).toBeCloseTo(0.1);
        expect(recovered.ticksDue).toBe(3);
        expect(recovered.tickCount).toBe(3);
    });

    it('rejects non-finite timestamps before any mutation, including the manual queue', () => {
        const clock = new Clock({ tickIntervalSeconds: 0.1 });

        clock.advance(1_000);
        clock.step(3);
        expect(() => clock.advance(Number.NaN)).toThrow(RangeError);
        expect(() => clock.advance(Number.POSITIVE_INFINITY)).toThrow(/finite/u);
        expect(clock.elapsedSeconds).toBe(0);
        expect(clock.tickCount).toBe(0);
        expect(clock.hasPendingSteps).toBe(true);

        const recovered = clock.advance(1_100);

        expect(recovered.elapsedSeconds).toBeCloseTo(0.1);
        expect(recovered.ticksDue).toBe(4);
    });

    it('rejects non-finite timestamps while paused without consuming manual steps', () => {
        const clock = new Clock({ paused: true });

        clock.step(2);
        expect(() => clock.advance(Number.NaN)).toThrow(RangeError);
        expect(clock.hasPendingSteps).toBe(true);
        expect(clock.advance(0).ticksDue).toBe(2);
    });

    it('runs queued manual steps while paused without advancing time', () => {
        const clock = new Clock({ paused: true });

        clock.step(20);

        expect(clock.advance(0).ticksDue).toBe(8);
        expect(clock.hasPendingSteps).toBe(true);
        expect(clock.advance(1).ticksDue).toBe(8);
        expect(clock.advance(2).ticksDue).toBe(4);
        expect(clock.hasPendingSteps).toBe(false);
        expect(clock.tickCount).toBe(20);
        expect(clock.elapsedSeconds).toBe(0);
    });

    it('restarts from a fresh timestamp after pausing and resuming', () => {
        const clock = new Clock({ tickIntervalSeconds: 0.1 });

        clock.advance(0);
        clock.advance(100);
        clock.pause();
        expect(clock.advance(1_000).elapsedSeconds).toBeCloseTo(0.1);

        clock.play();
        expect(clock.advance(2_000).elapsedSeconds).toBeCloseTo(0.1);
        expect(clock.advance(2_100).elapsedSeconds).toBeCloseTo(0.2);
        expect(clock.tickCount).toBe(2);
    });

    it('treats zero speed as stopped while preserving manual stepping', () => {
        const clock = new Clock({ speed: 0 });

        expect(clock.isRunning).toBe(false);
        expect(clock.advance(0).ticksDue).toBe(0);
        expect(clock.advance(1_000).elapsedSeconds).toBe(0);

        clock.step(1.9);
        expect(clock.advance(2_000).ticksDue).toBe(1);
        expect(clock.tickCount).toBe(1);
    });

    it('resets all progress and notifies subscribers only for effective changes', () => {
        const clock = new Clock({ tickIntervalSeconds: 0.1 });
        const listener = vi.fn<() => void>();
        const unsubscribe = clock.subscribe(listener);

        clock.pause();
        clock.pause();
        expect(listener).toHaveBeenCalledOnce();

        clock.setSpeed(Number.NaN);
        clock.setTickInterval(-1);
        expect(listener).toHaveBeenCalledOnce();

        clock.step(2);
        clock.advance(0);
        clock.reset();
        expect(listener).toHaveBeenCalledTimes(3);
        expect(clock.tickCount).toBe(0);
        expect(clock.elapsedSeconds).toBe(0);
        expect(clock.hasPendingSteps).toBe(false);
        expect(clock.isPaused).toBe(true);

        unsubscribe();
        clock.play();
        expect(listener).toHaveBeenCalledTimes(3);
    });

    it('isolates listener failures, aggregates them after the round, and keeps rounds stable', () => {
        const clock = new Clock({ paused: true });
        const calls: string[] = [];
        let unsubscribeSecond: (() => void) | null = null;

        clock.subscribe(() => {
            calls.push('first');
            clock.subscribe(() => calls.push('late'));
            unsubscribeSecond?.();
            throw new Error('boom');
        });
        unsubscribeSecond = clock.subscribe(() => calls.push('second'));
        clock.subscribe(() => calls.push('third'));
        let caught: unknown;

        try {
            clock.play();
        } catch (error) {
            caught = error;
        }

        expect(calls).toEqual(['first', 'third']);
        expect(caught).toBeInstanceOf(AggregateError);
        expect((caught as AggregateError).errors).toHaveLength(1);
        calls.length = 0;
        expect(() => clock.pause()).toThrow(AggregateError);
        expect(calls).toContain('late');
    });

    it('registers the same listener independently per subscription', () => {
        const clock = new Clock({ paused: true });
        const listener = vi.fn<() => void>();
        const unsubscribeFirst = clock.subscribe(listener);

        clock.subscribe(listener);
        unsubscribeFirst();
        clock.play();
        expect(listener).toHaveBeenCalledOnce();
    });
});
