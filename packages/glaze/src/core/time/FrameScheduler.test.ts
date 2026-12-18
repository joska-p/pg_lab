import { describe, expect, it, vi } from 'vite-plus/test';

import { Clock } from './Clock.ts';
import { FrameScheduler } from './FrameScheduler.ts';
import type { FrameInfo } from './types.ts';

/** Default fault observation point for schedulers under test: scheduling faults are absorbed. */
const ignoreFault = (): void => {};

function createFrameQueue() {
    const callbacks = new Map<number, FrameRequestCallback>();
    let nextHandle = 1;

    return {
        requestFrame: (callback: FrameRequestCallback): number => {
            const handle = nextHandle;

            nextHandle += 1;
            callbacks.set(handle, callback);

            return handle;
        },
        cancelFrame: (handle: number): void => {
            callbacks.delete(handle);
        },
        get size(): number {
            return callbacks.size;
        },
        runNext(timestampMilliseconds: number): void {
            const next = callbacks.entries().next().value;

            if (!next) {
                throw new Error('No animation frame is scheduled.');
            }

            const [handle, callback] = next;

            callbacks.delete(handle);
            callback(timestampMilliseconds);
        },
    };
}

describe('FrameScheduler', () => {
    it('renders on demand and sleeps when the clock is disabled', () => {
        const frames = createFrameQueue();
        const onFrame = vi.fn<(frame: FrameInfo) => void>();
        const scheduler = new FrameScheduler({
            clock: null,
            onFrame,
            onFault: ignoreFault,
            requestFrame: frames.requestFrame,
            cancelFrame: frames.cancelFrame,
        });

        scheduler.start();
        scheduler.start();
        expect(frames.size).toBe(1);

        frames.runNext(100);
        expect(onFrame).toHaveBeenLastCalledWith({
            timestampMilliseconds: 100,
            deltaSeconds: 0,
            elapsedSeconds: 0,
            ticksDue: 0,
            frameIndex: 0,
        });
        expect(frames.size).toBe(0);

        scheduler.invalidate();
        frames.runNext(150);
        expect(onFrame).toHaveBeenLastCalledWith({
            timestampMilliseconds: 150,
            deltaSeconds: 0.05,
            elapsedSeconds: 0,
            ticksDue: 0,
            frameIndex: 1,
        });
        expect(frames.size).toBe(0);

        scheduler.dispose();
    });

    it('keeps presenting frames while time runs, even when no tick is due', () => {
        const frames = createFrameQueue();
        const onFrame = vi.fn<(frame: FrameInfo) => void>();
        const scheduler = new FrameScheduler({
            clock: new Clock({ tickIntervalSeconds: 0.1 }),
            onFrame,
            onFault: ignoreFault,
            requestFrame: frames.requestFrame,
            cancelFrame: frames.cancelFrame,
        });

        scheduler.start();
        frames.runNext(0);
        frames.runNext(100);
        frames.runNext(150);

        const renderedFrames = onFrame.mock.calls.map(([frame]) => frame);

        expect(renderedFrames).toHaveLength(3);
        expect(renderedFrames[0]).toEqual({
            timestampMilliseconds: 0,
            deltaSeconds: 0,
            elapsedSeconds: 0,
            ticksDue: 0,
            frameIndex: 0,
        });
        expect(renderedFrames[1]).toEqual({
            timestampMilliseconds: 100,
            deltaSeconds: 0.1,
            elapsedSeconds: 0.1,
            ticksDue: 1,
            frameIndex: 1,
        });
        expect(renderedFrames[2]).toMatchObject({
            timestampMilliseconds: 150,
            deltaSeconds: 0.05,
            ticksDue: 0,
            frameIndex: 2,
        });
        expect(renderedFrames[2]?.elapsedSeconds).toBeCloseTo(0.15);
        expect(frames.size).toBe(1);

        scheduler.dispose();
        expect(frames.size).toBe(0);
    });

    it('wakes a paused scheduler for manual steps and then sleeps again', () => {
        const frames = createFrameQueue();
        const onFrame = vi.fn<(frame: FrameInfo) => void>();
        const clock = new Clock({ paused: true });
        const scheduler = new FrameScheduler({
            clock,
            onFrame,
            onFault: ignoreFault,
            requestFrame: frames.requestFrame,
            cancelFrame: frames.cancelFrame,
        });

        scheduler.start();
        frames.runNext(0);
        expect(frames.size).toBe(0);

        clock.step();
        expect(frames.size).toBe(1);
        frames.runNext(16);

        expect(onFrame).toHaveBeenCalledTimes(2);
        expect(onFrame.mock.calls[1]?.[0]).toMatchObject({ ticksDue: 1, elapsedSeconds: 0 });
        expect(frames.size).toBe(0);

        scheduler.dispose();
    });

    it('preserves invalidations requested during a frame', () => {
        const frames = createFrameQueue();
        const onFrame = vi.fn<(frame: FrameInfo) => void>();
        const scheduler = new FrameScheduler({
            clock: null,
            onFrame: (frame) => {
                onFrame(frame);

                if (frame.frameIndex === 0) {
                    scheduler.invalidate();
                }
            },
            onFault: ignoreFault,
            requestFrame: frames.requestFrame,
            cancelFrame: frames.cancelFrame,
        });

        scheduler.start();
        frames.runNext(0);
        expect(frames.size).toBe(1);
        frames.runNext(16);

        expect(onFrame).toHaveBeenCalledTimes(2);
        expect(frames.size).toBe(0);
        scheduler.dispose();
    });

    it('cancels pending work on stop and detaches clock subscriptions on dispose', () => {
        const frames = createFrameQueue();
        const clock = new Clock({ paused: true });
        const scheduler = new FrameScheduler({
            clock,
            onFrame: vi.fn<(frame: FrameInfo) => void>(),
            onFault: ignoreFault,
            requestFrame: frames.requestFrame,
            cancelFrame: frames.cancelFrame,
        });

        scheduler.start();
        expect(scheduler.isRunning).toBe(true);
        scheduler.stop();
        expect(scheduler.isRunning).toBe(false);
        expect(frames.size).toBe(0);

        scheduler.invalidate();
        expect(frames.size).toBe(0);

        scheduler.start();
        scheduler.dispose();
        clock.step();
        scheduler.start();
        scheduler.invalidate();
        scheduler.dispose();

        expect(frames.size).toBe(0);
        expect(scheduler.isRunning).toBe(false);
    });
});

describe('FrameScheduler time contracts (#19)', () => {
    it('reports a frame GlazeFault on a non-finite timestamp to onFault before any mutation', () => {
        const frames = createFrameQueue();
        const onFrame = vi.fn<(frame: FrameInfo) => void>();
        const onFault = vi.fn<(fault: unknown) => void>();
        const clock = new Clock({ tickIntervalSeconds: 0.1 });
        const scheduler = new FrameScheduler({
            clock,
            onFrame,
            onFault,
            requestFrame: frames.requestFrame,
            cancelFrame: frames.cancelFrame,
        });

        scheduler.start();
        frames.runNext(0);
        clock.step(2);

        expect(() => frames.runNext(Number.NaN)).not.toThrow();

        expect(onFault).toHaveBeenCalledOnce();
        expect(onFault.mock.calls[0]?.[0]).toMatchObject({ name: 'GlazeFault', phase: 'frame' });
        expect(onFault.mock.calls[0]?.[0]).toBeInstanceOf(Error);
        expect(onFrame).toHaveBeenCalledOnce();
        expect(clock.tickCount).toBe(0);
        expect(clock.elapsedSeconds).toBe(0);
        expect(clock.hasPendingSteps).toBe(true);
        expect(frames.size).toBe(0);

        scheduler.invalidate();
        frames.runNext(100);
        expect(onFrame.mock.calls[1]?.[0]).toMatchObject({ ticksDue: 3, deltaSeconds: 0.1 });
        scheduler.dispose();
    });

    it('ignores backwards timestamps without rendering or moving the render delta origin', () => {
        const frames = createFrameQueue();
        const onFrame = vi.fn<(frame: FrameInfo) => void>();
        const clock = new Clock({ tickIntervalSeconds: 0.1 });
        const scheduler = new FrameScheduler({
            clock,
            onFrame,
            onFault: ignoreFault,
            requestFrame: frames.requestFrame,
            cancelFrame: frames.cancelFrame,
        });

        scheduler.start();
        frames.runNext(0);
        frames.runNext(100);
        clock.step(1);
        frames.runNext(50);

        expect(onFrame).toHaveBeenCalledTimes(2);
        expect(clock.elapsedSeconds).toBeCloseTo(0.1);
        expect(clock.hasPendingSteps).toBe(true);
        expect(frames.size).toBe(1);

        frames.runNext(200);
        expect(onFrame.mock.calls[2]?.[0]).toMatchObject({
            timestampMilliseconds: 200,
            deltaSeconds: 0.1,
            ticksDue: 2,
            frameIndex: 2,
        });
        expect(clock.elapsedSeconds).toBeCloseTo(0.2);
        scheduler.dispose();
    });

    it('keeps the render-delta origin across a pause while the Clock restarts its own origin', () => {
        const frames = createFrameQueue();
        const onFrame = vi.fn<(frame: FrameInfo) => void>();
        const clock = new Clock({ tickIntervalSeconds: 0.1 });
        const scheduler = new FrameScheduler({
            clock,
            onFrame,
            onFault: ignoreFault,
            requestFrame: frames.requestFrame,
            cancelFrame: frames.cancelFrame,
        });

        scheduler.start();
        frames.runNext(0);
        frames.runNext(100);

        clock.pause();
        scheduler.invalidate();
        // Backwards relative to the last rendered frame (100 ms): ignored even
        // though the paused Clock restarted its own timestamp origin.
        frames.runNext(50);
        expect(onFrame).toHaveBeenCalledTimes(2);
        expect(frames.size).toBe(1);

        frames.runNext(200);
        // Presentation delta honestly reports the real 100 ms gap between rendered
        // frames; simulated time does not advance across the pause.
        expect(onFrame.mock.calls[2]?.[0]).toMatchObject({
            deltaSeconds: 0.1,
            elapsedSeconds: 0.1,
            ticksDue: 0,
            frameIndex: 2,
        });
        scheduler.dispose();
    });

    it('does not roll back consumed time or delivered ticks when a frame fails', () => {
        const frames = createFrameQueue();
        const seen: FrameInfo[] = [];
        let failures = 0;
        const clock = new Clock({ tickIntervalSeconds: 0.1 });
        const scheduler = new FrameScheduler({
            clock,
            onFrame: (frame) => {
                seen.push(frame);

                if (frame.frameIndex === 1 && failures === 0) {
                    failures += 1;
                    throw new Error('frame-boom');
                }
            },
            onFault: ignoreFault,
            requestFrame: frames.requestFrame,
            cancelFrame: frames.cancelFrame,
        });

        scheduler.start();
        frames.runNext(0);
        expect(() => frames.runNext(100)).toThrow(/frame-boom/u);

        // The failed frame was already delivered a tick: neither the tick count
        // nor the elapsed simulated time is rolled back (#19/#23).
        expect(clock.tickCount).toBe(1);
        expect(clock.elapsedSeconds).toBeCloseTo(0.1);

        scheduler.invalidate();
        frames.runNext(200);
        expect(seen[2]?.frameIndex).toBe(1);
        expect(clock.tickCount).toBe(2);
        expect(clock.elapsedSeconds).toBeCloseTo(0.2);
        scheduler.dispose();
    });
});

describe('FrameScheduler fault semantics', () => {
    it('does not advance frameIndex when onFrame throws, and freezes the frame snapshot', () => {
        const frames = createFrameQueue();
        const seen: FrameInfo[] = [];
        let failures = 1;
        const scheduler = new FrameScheduler({
            clock: null,
            onFrame: (frame) => {
                seen.push(frame);

                if (failures > 0) {
                    failures -= 1;
                    throw new Error('frame-boom');
                }
            },
            onFault: ignoreFault,
            requestFrame: frames.requestFrame,
            cancelFrame: frames.cancelFrame,
        });

        scheduler.start();
        expect(() => frames.runNext(0)).toThrow(/frame-boom/u);
        expect(Object.isFrozen(seen[0])).toBe(true);
        scheduler.invalidate();
        frames.runNext(16);
        expect(seen[1]?.frameIndex).toBe(0);
        scheduler.dispose();
    });
});
