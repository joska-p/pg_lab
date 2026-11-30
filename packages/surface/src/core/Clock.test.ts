import { describe, expect, it, vi } from 'vite-plus/test';

import { Clock } from './Clock';

describe('Clock', () => {
    it('initializes in playing state with zero time and deltaTime', () => {
        const clock = new Clock();
        expect(clock.isPlaying).toBe(true);
        expect(clock.time).toBe(0);
        expect(clock.deltaTime).toBe(0);
    });

    it('supports starting paused via options', () => {
        const clock = new Clock({ isPlaying: false });
        expect(clock.isPlaying).toBe(false);
        clock.update(0.1);
        expect(clock.time).toBe(0);
    });

    it('accumulates time when playing', () => {
        const clock = new Clock();
        clock.update(0.016);
        expect(clock.time).toBeCloseTo(0.016);
        expect(clock.deltaTime).toBeCloseTo(0.016);

        clock.update(0.033);
        expect(clock.time).toBeCloseTo(0.049);
        expect(clock.deltaTime).toBeCloseTo(0.033);
    });

    it('freezes time and zeroes deltaTime when paused', () => {
        const clock = new Clock();
        clock.update(0.1);
        expect(clock.time).toBeCloseTo(0.1);

        clock.pause();
        expect(clock.isPlaying).toBe(false);
        expect(clock.deltaTime).toBe(0);

        clock.update(0.05);
        expect(clock.time).toBeCloseTo(0.1);
        expect(clock.deltaTime).toBe(0);
    });

    it('resumes updating when unpaused', () => {
        const clock = new Clock();
        clock.update(0.1);
        clock.pause();
        clock.update(0.5);
        clock.play();
        expect(clock.isPlaying).toBe(true);

        clock.update(0.02);
        expect(clock.time).toBeCloseTo(0.12);
        expect(clock.deltaTime).toBeCloseTo(0.02);
    });

    it('toggles playing state', () => {
        const clock = new Clock();
        expect(clock.isPlaying).toBe(true);

        clock.togglePlay();
        expect(clock.isPlaying).toBe(false);

        clock.togglePlay();
        expect(clock.isPlaying).toBe(true);
    });

    it('resets time and deltaTime to zero', () => {
        const clock = new Clock();
        clock.update(1.5);
        expect(clock.time).toBeCloseTo(1.5);

        clock.reset();
        expect(clock.time).toBe(0);
        expect(clock.deltaTime).toBe(0);
    });

    it('notifies subscribers and increments version on control transitions only', () => {
        const clock = new Clock();
        const onChange = vi.fn();
        const unsub = clock.subscribe(onChange);

        const v0 = clock.getVersion();
        clock.update(0.016);
        expect(clock.getVersion()).toBe(v0);
        expect(onChange).not.toHaveBeenCalled();

        // Idempotent play() is a no-op
        clock.play();
        expect(onChange).not.toHaveBeenCalled();

        clock.pause();
        expect(clock.getVersion()).toBe(v0 + 1);
        expect(onChange).toHaveBeenCalledTimes(1);

        // Idempotent pause() is a no-op
        clock.pause();
        expect(onChange).toHaveBeenCalledTimes(1);

        clock.play();
        expect(clock.getVersion()).toBe(v0 + 2);
        expect(onChange).toHaveBeenCalledTimes(2);

        clock.reset();
        expect(clock.getVersion()).toBe(v0 + 3);
        expect(onChange).toHaveBeenCalledTimes(3);

        unsub();
        clock.pause();
        expect(onChange).toHaveBeenCalledTimes(3);
    });

    it('fires onReset callbacks when reset() is called', () => {
        const clock = new Clock();
        const onReset = vi.fn();
        const unsub = clock.onReset(onReset);

        clock.pause();
        expect(onReset).not.toHaveBeenCalled();

        clock.reset();
        expect(onReset).toHaveBeenCalledTimes(1);

        unsub();
        clock.reset();
        expect(onReset).toHaveBeenCalledTimes(1);
    });
});
