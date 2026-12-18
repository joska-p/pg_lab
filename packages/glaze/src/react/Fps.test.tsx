// @vitest-environment jsdom

import { act, cleanup, render, screen } from '@testing-library/react';
import { Component } from 'react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import type { PipelineDescription } from '../core/pipeline/types.ts';
import { createMockWebGl2, installAnimationFrames, installCanvas } from '../tests/webgl2Mock.ts';
import { Fps } from './Fps.tsx';
import { GlazeCanvas } from './GlazeCanvas.tsx';
import { GlazeProvider } from './GlazeProvider.tsx';

const EMPTY_PIPELINE: PipelineDescription = { passes: [] };

class ErrorBoundary extends Component<{ children: ReactNode }, { message: string | null }> {
    override state: { message: string | null } = { message: null };

    static getDerivedStateFromError(error: unknown) {
        return { message: error instanceof Error ? error.message : String(error) };
    }

    override render() {
        return this.state.message === null ? (
            this.props.children
        ) : (
            <output>{this.state.message || 'Oops.'}</output>
        );
    }
}

function Harness({
    showCanvas,
    updateIntervalMs = 250,
}: {
    showCanvas: boolean;
    updateIntervalMs?: number;
}) {
    return (
        <GlazeProvider>
            {showCanvas ? <GlazeCanvas pipeline={EMPTY_PIPELINE} /> : null}
            <Fps updateIntervalMs={updateIntervalMs} />
        </GlazeProvider>
    );
}

function renderHarness(updateIntervalMs?: number) {
    vi.stubGlobal('devicePixelRatio', 1);
    const frames = installAnimationFrames();
    const mock = createMockWebGl2();

    installCanvas(mock.gl);

    return {
        frames,
        mock,
        ...render(<Harness showCanvas updateIntervalMs={updateIntervalMs} />),
    };
}

function runFrame(
    frames: { runNext: (timestampMilliseconds: number) => void },
    timestampMilliseconds: number,
) {
    act(() => {
        frames.runNext(timestampMilliseconds);
    });
}

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('Fps', () => {
    it('shows a dash before the first frame and 0 fps from the first frame until a window completes', () => {
        const { frames, container } = renderHarness();

        expect(container.textContent).toBe('- fps');
        // A first RAF timestamp below the update interval still displays immediately:
        // throttling never compares against absolute RAF time zero (#19).
        runFrame(frames, 16);
        expect(container.textContent).toBe('0 fps');

        runFrame(frames, 100);
        runFrame(frames, 400);
        expect(container.textContent).toBe('0 fps');

        // Window [16, 516): frames at 16, 100, 400 -> 3 * 1000 / 500 = 6 fps.
        runFrame(frames, 516);
        expect(container.textContent).toBe('6 fps');
    });

    it('measures non-overlapping 500 ms windows and throttles display independently', () => {
        const { frames, container } = renderHarness(600);

        runFrame(frames, 1_000);
        expect(container.textContent).toBe('0 fps');

        for (const ts of [1_100, 1_200, 1_300, 1_400]) {
            runFrame(frames, ts);
        }

        // First completed window: 5 frames in [1000, 1500) -> 10 fps, displayed
        // immediately even though only 500 ms passed since the 0 fps display.
        runFrame(frames, 1_500);
        expect(container.textContent).toBe('10 fps');

        // Second window [1500, 2000) has 2 frames -> 4 fps, but the 600 ms
        // display throttle suppresses it (only 500 ms since the last display).
        runFrame(frames, 1_600);
        runFrame(frames, 2_000);
        expect(container.textContent).toBe('10 fps');

        // Third window [2000, 2500) has 4 frames -> 8 fps; 1000 ms since the
        // last display, so the throttle lets it through.
        for (const ts of [2_100, 2_200, 2_300]) {
            runFrame(frames, ts);
        }

        runFrame(frames, 2_500);
        expect(container.textContent).toBe('8 fps');
    });

    it('drops to 0 fps after the idle timeout, re-armed by every frame, and recovers with a fresh window', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const { frames, container } = renderHarness();

        runFrame(frames, 1_000);
        runFrame(frames, 1_100);
        act(() => {
            void vi.advanceTimersByTime(600);
        });
        expect(container.textContent).toBe('0 fps');

        // This frame completes the first window (2 frames over 700 ms -> 3 fps)
        // and re-arms the 1000 ms idle timeout.
        runFrame(frames, 1_700);
        expect(container.textContent).toBe('3 fps');
        act(() => {
            void vi.advanceTimersByTime(999);
        });
        expect(container.textContent).toBe('3 fps');
        act(() => {
            void vi.advanceTimersByTime(1);
        });
        expect(container.textContent).toBe('0 fps');

        // Recovery starts a fresh window: frames at 3000 and 3100 complete at
        // 3600 -> 2 * 1000 / 600 = 3 fps.
        runFrame(frames, 3_000);
        expect(container.textContent).toBe('0 fps');
        runFrame(frames, 3_100);
        runFrame(frames, 3_600);
        expect(container.textContent).toBe('3 fps');
    });

    it('displays the first window after idle immediately even when the throttle exceeds the window', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const { frames, container } = renderHarness(600);

        runFrame(frames, 1_000);
        runFrame(frames, 1_100);
        runFrame(frames, 1_500);
        expect(container.textContent).toBe('4 fps');

        // Idle timeout is max(1000, 4 * 600) = 2400 ms.
        act(() => {
            void vi.advanceTimersByTime(2_400);
        });
        expect(container.textContent).toBe('0 fps');

        // The recovered window [3000, 3600) holds 2 frames -> 3 fps. It is the
        // first completed window after idle, so it displays immediately instead
        // of being silently dropped by the 600 ms display throttle.
        runFrame(frames, 3_000);
        runFrame(frames, 3_100);
        runFrame(frames, 3_600);
        expect(container.textContent).toBe('3 fps');
    });

    it('shows a dash again when the canvas engine disappears and resets for a new engine', () => {
        const { frames, container, rerender } = renderHarness();

        runFrame(frames, 1_000);
        runFrame(frames, 1_100);
        runFrame(frames, 1_500);
        expect(container.textContent).toBe('4 fps');

        rerender(<Harness showCanvas={false} />);
        expect(container.textContent).toBe('- fps');

        rerender(<Harness showCanvas />);
        expect(container.textContent).toBe('- fps');
        runFrame(frames, 2_000);
        expect(container.textContent).toBe('0 fps');
    });

    it('throws a configuration error for invalid updateIntervalMs before subscribing', () => {
        for (const updateIntervalMs of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
            render(
                <ErrorBoundary>
                    <GlazeProvider>
                        <Fps updateIntervalMs={updateIntervalMs} />
                    </GlazeProvider>
                </ErrorBoundary>,
            );
            expect(
                screen.getByText(/updateIntervalMs must be finite and strictly positive/u),
            ).toBeTruthy();
            cleanup();
        }
    });
});
