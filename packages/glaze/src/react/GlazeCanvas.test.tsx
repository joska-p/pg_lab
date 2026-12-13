// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { Component } from 'react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import type { Engine } from '../core/engine/Engine.ts';
import type { PipelineDescription } from '../core/pipeline/types.ts';
import { createMockWebGl2, installAnimationFrames, installCanvas } from '../tests/webgl2Mock.ts';
import { GlazeCanvas } from './GlazeCanvas.tsx';
import { GlazeProvider } from './GlazeProvider.tsx';
import { useEngine } from './hooks.ts';

const EMPTY_PIPELINE: PipelineDescription = { passes: [] };
const REVISION_PIPELINE: PipelineDescription = {
    passes: [
        {
            id: 'draw',
            cadence: 'frame',
            fragmentShader: 'uniform float uRevision;',
            target: 'screen',
        },
    ],
};

function EngineReadout({ onEngine }: { onEngine?: (engine: Engine | null) => void }) {
    const engine = useEngine();
    onEngine?.(engine);
    return <output>{engine ? 'mounted' : 'idle'}</output>;
}

class ErrorBoundary extends Component<{ children: ReactNode }, { message: string | null }> {
    state = { message: null };

    static getDerivedStateFromError(error: unknown) {
        return { message: error instanceof Error ? error.message : String(error) };
    }

    render() {
        return this.state.message ? <output>{this.state.message}</output> : this.props.children;
    }
}

function Harness({
    showCanvas,
    onError,
    onEngine,
    frameUniforms,
    pipeline = EMPTY_PIPELINE,
}: {
    showCanvas: boolean;
    onError?: (error: Error) => void;
    onEngine?: (engine: Engine | null) => void;
    frameUniforms?: () => { uRevision: number };
    pipeline?: PipelineDescription;
}) {
    return (
        <GlazeProvider>
            {showCanvas ? (
                <GlazeCanvas pipeline={pipeline} onError={onError} frameUniforms={frameUniforms} />
            ) : null}
            <EngineReadout onEngine={onEngine} />
        </GlazeProvider>
    );
}

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('GlazeCanvas', () => {
    it('publishes its engine on mount and clears it on unmount', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        const mock = createMockWebGl2();
        installCanvas(mock.gl);
        let publishedEngine: Engine | null = null;

        const { rerender } = render(
            <Harness showCanvas={true} onEngine={(engine) => (publishedEngine = engine)} />,
        );
        expect(screen.getByText('mounted')).toBeTruthy();
        expect(publishedEngine).not.toBeNull();

        rerender(<Harness showCanvas={false} onEngine={(engine) => (publishedEngine = engine)} />);
        expect(screen.getByText('idle')).toBeTruthy();
        expect(publishedEngine).toBeNull();
    });

    it('resizes the engine when the observed canvas rectangle changes', () => {
        vi.stubGlobal('devicePixelRatio', 2);
        installAnimationFrames();
        const harness = installCanvas(createMockWebGl2().gl, { width: 100, height: 50 });
        const { container } = render(<Harness showCanvas={true} />);
        const canvas = container.querySelector('canvas');
        if (!canvas) {
            throw new Error('Expected a mounted canvas.');
        }

        expect(canvas.width).toBe(200);
        expect(canvas.height).toBe(100);

        harness.setRect(150, 75);
        harness.triggerResize();

        expect(canvas.width).toBe(300);
        expect(canvas.height).toBe(150);
    });

    it('reports engine initialization errors through onError without publishing an engine', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        installCanvas(null);
        const onError = vi.fn<(error: Error) => void>();

        render(<Harness showCanvas={true} onError={onError} />);

        expect(onError).toHaveBeenCalledTimes(1);
        expect(onError.mock.calls[0]?.[0]).toMatchObject({
            message: expect.stringMatching(/WebGL2/),
        });
        expect(screen.getByText('idle')).toBeTruthy();
    });

    it('uses the latest frameUniforms callback without recreating the engine', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();
        const mock = createMockWebGl2();
        installCanvas(mock.gl);

        let publishedEngine: Engine | null = null;
        const captureEngine = (engine: Engine | null) => {
            publishedEngine = engine;
        };
        const { rerender } = render(
            <Harness
                showCanvas={true}
                onEngine={captureEngine}
                pipeline={REVISION_PIPELINE}
                frameUniforms={() => ({ uRevision: 1 })}
            />,
        );
        const firstEngine = publishedEngine;
        frames.runNext(0);
        expect(mock.uniformUploads.at(-1)).toEqual({ name: 'uRevision', values: [1] });

        mock.uniformUploads.length = 0;
        rerender(
            <Harness
                showCanvas={true}
                onEngine={captureEngine}
                pipeline={REVISION_PIPELINE}
                frameUniforms={() => ({ uRevision: 2 })}
            />,
        );
        frames.runNext(16);

        expect(mock.uniformUploads.at(-1)).toEqual({ name: 'uRevision', values: [2] });
        expect(publishedEngine).toBe(firstEngine);
    });

    it('rethrows initialization errors when no onError handler is supplied', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
        installAnimationFrames();
        installCanvas(null);

        render(
            <ErrorBoundary>
                <Harness showCanvas={true} />
            </ErrorBoundary>,
        );

        expect(screen.getByText(/WebGL2/)).toBeTruthy();
        consoleError.mockRestore();
    });
});

describe('GlazeCanvas fault routing (#23)', () => {
    it('routes a frame fault to the latest onError handler with phase frame', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();
        installCanvas(createMockWebGl2().gl);
        const first = vi.fn<(error: Error) => void>();
        const latest = vi.fn<(error: Error) => void>();
        let fail = false;
        const { rerender } = render(
            <Harness
                showCanvas={true}
                onError={first}
                frameUniforms={() => {
                    if (fail) {
                        throw new Error('frame-boom');
                    }
                    return { uRevision: 1 };
                }}
            />,
        );
        rerender(
            <Harness
                showCanvas={true}
                onError={latest}
                frameUniforms={() => {
                    if (fail) {
                        throw new Error('frame-boom');
                    }
                    return { uRevision: 1 };
                }}
            />,
        );
        fail = true;
        frames.runNext(0);
        expect(first).not.toHaveBeenCalled();
        expect(latest).toHaveBeenCalledTimes(1);
        expect(latest.mock.calls[0]?.[0]).toMatchObject({ phase: 'frame' });
    });
});
