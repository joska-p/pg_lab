// @vitest-environment jsdom

import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import type { PipelineDescription } from '../core/pipeline/types.ts';
import { installAnimationFrames } from '../tests/animationFrames.ts';
import { installCanvas } from '../tests/reactCanvas.ts';
import { createMockWebGl2 } from '../tests/webgl2Mock.ts';
import { Fps } from './Fps.tsx';
import { GlazeCanvas } from './GlazeCanvas.tsx';
import { GlazeProvider } from './GlazeProvider.tsx';

const EMPTY_PIPELINE: PipelineDescription = { passes: [] };

function Harness({ showCanvas }: { showCanvas: boolean }) {
    return (
        <GlazeProvider>
            {showCanvas ? <GlazeCanvas pipeline={EMPTY_PIPELINE} /> : null}
            <Fps updateIntervalMs={250} smoothing={1} />
        </GlazeProvider>
    );
}

function renderHarness() {
    vi.stubGlobal('devicePixelRatio', 1);
    const frames = installAnimationFrames();
    const mock = createMockWebGl2();
    installCanvas(mock.gl);
    return { frames, mock, ...render(<Harness showCanvas={true} />) };
}

function runFrame(
    frames: ReturnType<typeof installAnimationFrames>,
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
    it('renders nothing until the engine has produced a measurable frame', () => {
        const { frames, container } = renderHarness();

        expect(container.textContent).toBe('');
        runFrame(frames, 1_000);
        expect(container.textContent).toBe('');

        runFrame(frames, 1_010);
        expect(screen.getByText('100 fps')).toBeTruthy();
    });

    it('throttles display updates to its interval', () => {
        const { frames, container } = renderHarness();

        runFrame(frames, 1_000);
        runFrame(frames, 1_010);
        expect(container.textContent).toBe('100 fps');

        runFrame(frames, 1_060);
        expect(container.textContent).toBe('100 fps');

        runFrame(frames, 1_260);
        expect(container.textContent).toBe('5 fps');
    });

    it('falls back to zero after an idle period', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const { frames, container } = renderHarness();

        runFrame(frames, 1_000);
        runFrame(frames, 1_010);
        expect(container.textContent).toBe('100 fps');

        act(() => {
            void vi.advanceTimersByTime(1_000);
        });
        expect(container.textContent).toBe('0 fps');
    });

    it('clears the stale readout when the canvas engine disappears', () => {
        const { frames, container, rerender } = renderHarness();
        runFrame(frames, 1_000);
        runFrame(frames, 1_010);
        expect(container.textContent).toBe('100 fps');

        rerender(<Harness showCanvas={false} />);
        expect(container.textContent).toBe('');
    });
});
