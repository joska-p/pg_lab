// @vitest-environment jsdom

import { act, cleanup, render, screen } from '@testing-library/react';
import { Component, StrictMode, useEffect, useLayoutEffect } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import type { Engine } from '../core/engine/Engine.ts';
import type { EngineStore } from '../core/engine/EngineStore.ts';
import type { GlazeFault } from '../core/errors.ts';
import type { PipelineDescription } from '../core/pipeline/types.ts';
import { Uniforms } from '../core/pipeline/Uniforms.ts';
import { Pointer } from '../core/pointer/Pointer.ts';
import { Clock } from '../core/time/Clock.ts';
import type { FrameInfo } from '../core/time/types.ts';
import { View } from '../core/view/View.ts';
import { createMockWebGl2, installAnimationFrames, installCanvas } from '../tests/webgl2Mock.ts';
import { GlazeCanvas } from './GlazeCanvas.tsx';
import { GlazeProvider } from './GlazeProvider.tsx';
import { useEngine, useEngineStore, useGlazeControllers } from './hooks.ts';
import type { GlazeControllers } from './types.ts';

const EMPTY_PIPELINE: PipelineDescription = { passes: [] };

function buildMarkerPipeline(marker: string): PipelineDescription {
    return {
        passes: [
            {
                id: 'draw',
                cadence: 'frame',
                fragmentShader: `uniform float ${marker};`,
                target: 'screen',
            },
        ],
    };
}

const REVISION_PIPELINE: PipelineDescription = buildMarkerPipeline('uRevision');

/** Stable identity on purpose: the test proves a stable `frameUniforms` prop spares the engine. */
const stableFrameUniforms = () => ({ uRevision: 1 });

function requireEngine(engine: Engine | null): Engine {
    if (!engine) {
        throw new Error('Expected a published Engine.');
    }

    return engine;
}

function EngineReadout({ onEngine }: { onEngine?: (engine: Engine | null) => void }) {
    const engine = useEngine();

    onEngine?.(engine);

    return <output>{engine ? 'mounted' : 'idle'}</output>;
}

function CaptureControllers({ onCapture }: { onCapture: (value: GlazeControllers) => void }) {
    onCapture(useGlazeControllers());

    return null;
}

function StoreCapture({ onStore }: { onStore: (store: EngineStore) => void }) {
    onStore(useEngineStore());

    return null;
}

function PublicationLog({ onEngine }: { onEngine: (engine: Engine | null) => void }) {
    const store = useEngineStore();

    useLayoutEffect(() => store.subscribe(() => onEngine(store.get())), [store, onEngine]);

    return null;
}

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

/**
 * Provider-stable retry probe (I8): the provider survives the error-boundary retry while the
 * boundary remounts the canvas below it, exercising the parked-fault reset on republish.
 */
function RetryProbe({
    retry,
    onEngine,
}: {
    retry: number;
    onEngine: (engine: Engine | null) => void;
}) {
    return (
        <GlazeProvider>
            <ErrorBoundary key={retry}>
                <GlazeCanvas
                    pipeline={EMPTY_PIPELINE}
                    frameUniforms={
                        retry === 0
                            ? () => {
                                  throw new Error('frame-boom');
                              }
                            : stableFrameUniforms
                    }
                />
            </ErrorBoundary>
            <EngineReadout onEngine={onEngine} />
        </GlazeProvider>
    );
}

function Harness({
    showCanvas,
    onError,
    onEngine,
    frameUniforms,
    pipeline = EMPTY_PIPELINE,
    clock,
    className,
    style,
}: {
    showCanvas: boolean;
    onError?: (fault: GlazeFault) => void;
    onEngine?: (engine: Engine | null) => void;
    frameUniforms?: () => { uRevision: number };
    pipeline?: PipelineDescription;
    clock?: Clock | null;
    className?: string;
    style?: CSSProperties;
}) {
    return (
        <GlazeProvider clock={clock}>
            {showCanvas ? (
                <GlazeCanvas
                    pipeline={pipeline}
                    onError={onError}
                    frameUniforms={frameUniforms}
                    className={className}
                    style={style}
                />
            ) : null}
            <EngineReadout onEngine={onEngine} />
        </GlazeProvider>
    );
}

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe('GlazeCanvas', () => {
    it('publishes its engine on mount and clears it on unmount', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        const mock = createMockWebGl2();

        installCanvas(mock.gl);
        let publishedEngine: Engine | null = null;

        const { rerender } = render(
            <Harness showCanvas onEngine={(engine) => (publishedEngine = engine)} />,
        );

        expect(screen.getByText('mounted')).toBeTruthy();
        expect(publishedEngine).not.toBeNull();

        rerender(<Harness showCanvas={false} onEngine={(engine) => (publishedEngine = engine)} />);
        expect(screen.getByText('idle')).toBeTruthy();
        expect(publishedEngine).toBeNull();
    });

    it.each(['before', 'after'])(
        'renders a sibling useEngine() as null before the canvas mounts, canvas %s the sibling (C10)',
        (position) => {
            vi.stubGlobal('devicePixelRatio', 1);
            installAnimationFrames();
            installCanvas(createMockWebGl2().gl);
            const readouts: (Engine | null)[] = [];

            function Probe() {
                readouts.push(useEngine());

                return null;
            }

            const probe = <Probe />;
            const canvas = <GlazeCanvas pipeline={EMPTY_PIPELINE} />;

            render(
                <GlazeProvider>
                    {position === 'before' ? probe : canvas}
                    {position === 'before' ? canvas : probe}
                </GlazeProvider>,
            );

            expect(readouts[0]).toBeNull();
            expect(readouts.at(-1)).not.toBeNull();
        },
    );

    it('disposes the Engine exactly once on unmount, not at context loss (C11)', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        const mock = createMockWebGl2();

        installCanvas(mock.gl);
        const { container, unmount } = render(<Harness showCanvas />);
        const canvas = container.querySelector('canvas');

        act(() => {
            canvas?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
        });
        expect(mock.deletions.vertexArrays).toEqual([]);

        unmount();
        expect(mock.deletions.vertexArrays).toHaveLength(1);
    });

    it('rejects a second canvas without replacing or reporting the first engine as a fault', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        installCanvas(createMockWebGl2().gl);
        const onError = vi.fn<(error: Error) => void>();
        let store: EngineStore | undefined;
        const captureStore = (value: EngineStore) => (store = value);

        render(
            <GlazeProvider>
                <GlazeCanvas pipeline={EMPTY_PIPELINE} onError={onError} />
                <ErrorBoundary>
                    <GlazeCanvas pipeline={EMPTY_PIPELINE} onError={onError} />
                </ErrorBoundary>
                <StoreCapture onStore={captureStore} />
                <EngineReadout />
            </GlazeProvider>,
        );

        expect(screen.getByText(/at most one GlazeCanvas/u)).toBeTruthy();
        expect(onError).not.toHaveBeenCalled();
        expect(store?.get()).not.toBeNull();
        expect(screen.getByText('mounted')).toBeTruthy();
    });

    it('releases the canvas claim when the first mount fails so a sibling can mount', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        const canvasHarness = installCanvas(createMockWebGl2().gl);
        const onError = vi.fn<(error: Error) => void>();

        canvasHarness.faults.onNextCall('ResizeObserver');

        const { rerender } = render(
            <GlazeProvider>
                <GlazeCanvas pipeline={EMPTY_PIPELINE} onError={onError} />
                <EngineReadout />
            </GlazeProvider>,
        );

        expect(onError).toHaveBeenCalledOnce();
        expect(screen.getByText('idle')).toBeTruthy();

        rerender(
            <GlazeProvider>
                <GlazeCanvas pipeline={EMPTY_PIPELINE} onError={onError} />
                <GlazeCanvas pipeline={EMPTY_PIPELINE} />
                <EngineReadout />
            </GlazeProvider>,
        );
        expect(screen.queryByText(/at most one GlazeCanvas/u)).toBeNull();
        expect(screen.getByText('mounted')).toBeTruthy();
    });

    it('resizes the engine when the observed canvas rectangle changes', () => {
        vi.stubGlobal('devicePixelRatio', 2);
        installAnimationFrames();
        const harness = installCanvas(createMockWebGl2().gl, { width: 100, height: 50 });
        const { container } = render(<Harness showCanvas />);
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

        render(<Harness showCanvas onError={onError} />);

        expect(onError).toHaveBeenCalledOnce();
        expect(onError.mock.calls[0]?.[0]).toMatchObject({
            message: expect.stringMatching(/WebGL2/u),
        });
        expect(screen.getByText('idle')).toBeTruthy();
    });

    it.each(['ResizeObserver', 'ResizeObserver.observe', 'requestAnimationFrame'])(
        'rolls back a %s setup failure before publication',
        (faultName) => {
            vi.stubGlobal('devicePixelRatio', 1);
            const frames = installAnimationFrames();
            const canvasHarness = installCanvas(createMockWebGl2().gl);
            const faults =
                faultName === 'requestAnimationFrame' ? frames.faults : canvasHarness.faults;

            faults.onNextCall(faultName);
            const onError = vi.fn<(error: Error) => void>();
            let store: EngineStore | undefined;

            render(
                <GlazeProvider>
                    <GlazeCanvas pipeline={EMPTY_PIPELINE} onError={onError} />
                    <StoreCapture onStore={(value) => (store = value)} />
                    <EngineReadout />
                </GlazeProvider>,
            );

            expect(onError).toHaveBeenCalledOnce();
            expect(onError.mock.calls[0]?.[0]).toMatchObject({ phase: 'setup' });
            expect(store?.get()).toBeNull();
            expect(screen.getByText('idle')).toBeTruthy();
            expect(frames.pendingCallbackCount).toBe(0);
        },
    );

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
                showCanvas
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
                showCanvas
                onEngine={captureEngine}
                pipeline={REVISION_PIPELINE}
                frameUniforms={() => ({ uRevision: 2 })}
            />,
        );
        frames.runNext(16);

        expect(mock.uniformUploads.at(-1)).toEqual({ name: 'uRevision', values: [2] });
        expect(publishedEngine).toBe(firstEngine);
    });

    it.each([
        ['null', null],
        ['paused', new Clock({ paused: true })],
    ])('invalidates a %s clock when frameUniforms changes or is removed', (_name, clock) => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();
        const mock = createMockWebGl2();

        installCanvas(mock.gl);
        let publishedEngine: Engine | null = null;
        const captureEngine = (engine: Engine | null) => (publishedEngine = engine);
        const onError = vi.fn<(fault: GlazeFault) => void>();
        const canvas = (frameUniforms?: () => { uRevision: number }) => (
            <GlazeProvider clock={clock}>
                <GlazeCanvas
                    pipeline={REVISION_PIPELINE}
                    frameUniforms={frameUniforms}
                    onError={onError}
                />
                <EngineReadout onEngine={captureEngine} />
            </GlazeProvider>
        );

        const { rerender } = render(canvas(() => ({ uRevision: 1 })));
        const firstEngine = publishedEngine;

        frames.runNext(0);
        expect(mock.uniformUploads.at(-1)).toEqual({ name: 'uRevision', values: [1] });

        mock.uniformUploads.length = 0;
        rerender(canvas(() => ({ uRevision: 2 })));
        expect(publishedEngine).toBe(firstEngine);
        expect(frames.pendingCallbackCount).toBe(1);
        frames.runNext(16);
        expect(mock.uniformUploads.at(-1)).toEqual({ name: 'uRevision', values: [2] });

        mock.uniformUploads.length = 0;
        rerender(canvas());
        expect(publishedEngine).toBe(firstEngine);
        expect(frames.pendingCallbackCount).toBe(1);
        frames.runNext(32);
        expect(mock.uniformUploads.some((upload) => upload.name === 'uRevision')).toBe(false);
        expect(onError).toHaveBeenCalledWith(
            expect.objectContaining({
                phase: 'frame',
                cause: expect.objectContaining({
                    message: expect.stringMatching(/uRevision.*receives no value/u),
                }),
            }),
        );
    });

    it('warns in DEV when the pipeline prop changes identity across renders', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        installCanvas(createMockWebGl2().gl);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

        const { rerender } = render(<Harness showCanvas pipeline={EMPTY_PIPELINE} />);

        expect(warn).not.toHaveBeenCalled();

        rerender(<Harness showCanvas pipeline={EMPTY_PIPELINE} />);
        expect(warn).not.toHaveBeenCalled();

        const replacementPipeline: PipelineDescription = { passes: [] };

        rerender(<Harness showCanvas pipeline={replacementPipeline} />);
        expect(warn).toHaveBeenCalledOnce();
        expect(warn.mock.calls[0]?.[0]).toMatch(/referentially stable/u);

        rerender(<Harness showCanvas pipeline={replacementPipeline} />);
        expect(warn).toHaveBeenCalledOnce();
    });

    it('publishes a transient null and resets presentation history while retaining controllers', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();
        const mock = createMockWebGl2();

        installCanvas(mock.gl);
        const clock = new Clock();
        const view = new View();
        const pointer = new Pointer();
        const uniforms = new Uniforms({ uValue: 1 });
        let publishedEngine: Engine | null = null;
        const observedTransitions: (Engine | null)[] = [];
        const captureEngine = (engine: Engine | null) => (publishedEngine = engine);
        const observeEngine = (engine: Engine | null) => observedTransitions.push(engine);
        const canvas = (pipeline: PipelineDescription) => (
            <GlazeProvider clock={clock} view={view} pointer={pointer} uniforms={uniforms}>
                <GlazeCanvas pipeline={pipeline} />
                <EngineReadout onEngine={captureEngine} />
                <PublicationLog onEngine={observeEngine} />
            </GlazeProvider>
        );
        const { rerender } = render(canvas(EMPTY_PIPELINE));
        const firstEngine = requireEngine(publishedEngine);

        frames.runNext(100);
        frames.runNext(116);
        view.zoomAt(2, { x: 0, y: 0 });
        pointer.move({ x: 3, y: 4 });
        uniforms.set('uValue', 7);
        observedTransitions.length = 0;

        rerender(canvas({ passes: [] }));
        const replacementEngine = requireEngine(publishedEngine);

        expect(replacementEngine).not.toBe(firstEngine);
        expect(observedTransitions).toEqual([null, replacementEngine]);
        expect(mock.deletions.vertexArrays).toHaveLength(1);

        const replacementFrame = vi.fn<(frame: FrameInfo) => void>();

        replacementEngine.subscribeFrame(replacementFrame);
        frames.runNext(200);
        expect(replacementFrame.mock.calls[0]?.[0]).toMatchObject({
            frameIndex: 0,
            deltaSeconds: 0,
            elapsedSeconds: 0.1,
        });
        expect(clock.elapsedSeconds).toBeCloseTo(0.1);
        expect(view.zoom).toBe(2);
        expect(pointer.position).toEqual({ x: 3, y: 4 });
        expect(uniforms.get('uValue')).toBe(7);
    });

    it('leaves one live engine and one controller set after StrictMode replay', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();
        const mock = createMockWebGl2();
        const canvasHarness = installCanvas(mock.gl);
        const engines: Engine[] = [];

        const recordEngine = (engine: Engine | null) => {
            if (engine) {
                engines.push(engine);
            }
        };

        let controllers: GlazeControllers | undefined;

        render(
            <StrictMode>
                <GlazeProvider>
                    <GlazeCanvas pipeline={EMPTY_PIPELINE} />
                    <EngineReadout />
                    <PublicationLog onEngine={recordEngine} />
                    <CaptureControllers onCapture={(value) => (controllers = value)} />
                </GlazeProvider>
            </StrictMode>,
        );

        expect(engines).toHaveLength(2);
        const firstEngine = engines[0];
        const currentEngine = engines[1];

        if (!firstEngine || !currentEngine) {
            throw new Error('Expected both StrictMode Engine instances.');
        }

        expect(currentEngine).not.toBe(firstEngine);
        expect(canvasHarness.observers).toHaveLength(2);
        expect(canvasHarness.observers[0]?.isDisconnected()).toBe(true);
        expect(canvasHarness.observers[1]?.isObserved()).toBe(true);
        expect(frames.pendingCallbackCount).toBe(1);
        expect(controllers?.view).toBeInstanceOf(View);

        const staleFrame = vi.fn<(frame: FrameInfo) => void>();
        const currentFrame = vi.fn<(frame: FrameInfo) => void>();

        firstEngine.subscribeFrame(staleFrame);
        currentEngine.subscribeFrame(currentFrame);
        frames.runNext(0);
        expect(staleFrame).not.toHaveBeenCalled();
        expect(currentFrame).toHaveBeenCalledOnce();
    });

    it('ends an active stroke without re-pressing the retained pointer on recreation', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        const canvasHarness = installCanvas(createMockWebGl2().gl);
        const pointer = new Pointer();
        let publishedEngine: Engine | null = null;
        const canvas = (pipeline: PipelineDescription) => (
            <GlazeProvider clock={null} pointer={pointer}>
                <GlazeCanvas pipeline={pipeline} />
                <EngineReadout onEngine={(engine) => (publishedEngine = engine)} />
            </GlazeProvider>
        );
        const { container, rerender } = render(canvas(EMPTY_PIPELINE));
        const firstEngine = requireEngine(publishedEngine);
        const element = container.querySelector('canvas');

        if (!element) {
            throw new Error('Expected a mounted canvas.');
        }

        canvasHarness.pointer.press(element, { button: 0, pointerId: 4 });
        expect(pointer.pressed).toBe(true);

        rerender(canvas({ passes: [] }));
        expect(requireEngine(publishedEngine)).not.toBe(firstEngine);
        expect(pointer.pressed).toBe(false);

        canvasHarness.pointer.move(element, { button: 0, pointerId: 4, clientX: 50 });
        expect(pointer.pressed).toBe(false);
    });

    it('survives a loss/restore cycle with one stable Engine identity while preserving controllers', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();

        installCanvas(createMockWebGl2().gl);
        const onError = vi.fn<(error: Error) => void>();
        const view = new View({ center: { x: 2, y: -3 }, zoom: 4 });
        const uniforms = new Uniforms({ uGain: 0.75 });
        const clock = new Clock({ paused: false });
        const pointer = new Pointer();

        pointer.move({ x: 10, y: 20 });

        let publishedEngine: Engine | null = null;
        const onEngineEffect = vi.fn<(engine: Engine) => void>();

        function ConsumerEffect() {
            const engine = useEngine();

            useEffect(() => {
                if (engine) {
                    onEngineEffect(engine);
                }
            }, [engine]);

            return null;
        }

        const captureEngine = (engine: Engine | null) => (publishedEngine = engine);
        const { container } = render(
            <GlazeProvider clock={clock} view={view} uniforms={uniforms} pointer={pointer}>
                <GlazeCanvas pipeline={EMPTY_PIPELINE} onError={onError} />
                <EngineReadout onEngine={captureEngine} />
                <ConsumerEffect />
            </GlazeProvider>,
        );
        const firstEngine = requireEngine(publishedEngine);
        const firstCanvas = container.querySelector('canvas');
        const firstFrame = vi.fn<(frame: FrameInfo) => void>();

        firstEngine.subscribeFrame(firstFrame);
        frames.runNext(0);
        expect(firstFrame.mock.calls[0]?.[0]).toMatchObject({ frameIndex: 0 });
        expect(onEngineEffect).toHaveBeenCalledOnce();
        expect(onEngineEffect).toHaveBeenLastCalledWith(firstEngine);

        const loss = new Event('webglcontextlost', { cancelable: true });

        act(() => {
            firstCanvas?.dispatchEvent(loss);
        });
        expect(loss.defaultPrevented).toBe(true);
        expect(onError).not.toHaveBeenCalled();
        // C2: the Engine stays published throughout the episode; loss is an event, not a fault.
        expect(publishedEngine).toBe(firstEngine);
        expect(screen.getByText('mounted')).toBeTruthy();
        expect(frames.pendingCallbackCount).toBe(0);
        expect(container.querySelector('canvas')).toBe(firstCanvas);

        act(() => {
            firstCanvas?.dispatchEvent(new Event('webglcontextrestored'));
        });
        // C1: the same instance is still published; no consumer effect re-ran.
        expect(requireEngine(publishedEngine)).toBe(firstEngine);
        expect(container.querySelector('canvas')).toBe(firstCanvas);
        expect(onError).not.toHaveBeenCalled();
        expect(onEngineEffect).toHaveBeenCalledOnce();
        expect(onEngineEffect).toHaveBeenLastCalledWith(firstEngine);
        expect(view.center).toEqual({ x: 2, y: -3 });
        expect(view.zoom).toBe(4);
        expect(uniforms.get('uGain')).toBe(0.75);
        expect(pointer.position).toEqual({ x: 10, y: 20 });

        const restoredFrame = vi.fn<(frame: FrameInfo) => void>();

        firstEngine.subscribeFrame(restoredFrame);
        frames.runNext(16);
        expect(restoredFrame.mock.calls[0]?.[0]).toMatchObject({ frameIndex: 1 });
    });

    it('retains a pipeline change made while the context is lost and mounts on restoration (C8/F4)', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();
        const mock = createMockWebGl2();

        installCanvas(mock.gl);
        const onError = vi.fn<(error: Error) => void>();
        const onContextRestored = vi.fn<() => void>();
        let publishedEngine: Engine | null = null;
        const captureEngine = (engine: Engine | null) => (publishedEngine = engine);
        const canvas = (pipeline: PipelineDescription) => (
            <GlazeProvider>
                <GlazeCanvas
                    pipeline={pipeline}
                    onError={onError}
                    onContextRestored={onContextRestored}
                />
                <EngineReadout onEngine={captureEngine} />
            </GlazeProvider>
        );
        const programCount = () =>
            mock.calls.filter((call) => call.method === 'createProgram').length;
        const compiledSources = () =>
            mock.calls
                .filter((call) => call.method === 'shaderSource')
                .map((call) => String(call.args[1]));

        const { container, rerender } = render(canvas(buildMarkerPipeline('uFirst')));
        const firstEngine = requireEngine(publishedEngine);
        const element = container.querySelector('canvas');

        expect(programCount()).toBe(1);

        act(() => {
            element?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
        });

        rerender(canvas(buildMarkerPipeline('uSecond')));
        // C8: no Engine is constructed on the lost context; the pending pipeline waits.
        expect(publishedEngine).toBeNull();
        expect(programCount()).toBe(1);
        expect(onError).not.toHaveBeenCalled();

        rerender(canvas(buildMarkerPipeline('uThird')));
        expect(publishedEngine).toBeNull();
        expect(programCount()).toBe(1);

        act(() => {
            element?.dispatchEvent(new Event('webglcontextrestored'));
        });

        const replacementEngine = requireEngine(publishedEngine);

        expect(replacementEngine).not.toBe(firstEngine);
        expect(programCount()).toBe(2);
        expect(compiledSources().some((source) => source.includes('uThird'))).toBe(true);
        expect(compiledSources().some((source) => source.includes('uSecond'))).toBe(false);
        expect(onError).not.toHaveBeenCalled();
        expect(onContextRestored).toHaveBeenCalledOnce();
        expect(frames.pendingCallbackCount).toBe(1);
    });

    it('reports a restore-time deferred mount failure as a context-loss fault (I3)', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        const mock = createMockWebGl2();

        installCanvas(mock.gl);
        const onError = vi.fn<(error: Error) => void>();
        const onContextRestored = vi.fn<() => void>();
        let publishedEngine: Engine | null = null;
        const captureEngine = (engine: Engine | null) => (publishedEngine = engine);
        const canvas = (pipeline: PipelineDescription) => (
            <GlazeProvider>
                <GlazeCanvas
                    pipeline={pipeline}
                    onError={onError}
                    onContextRestored={onContextRestored}
                />
                <EngineReadout onEngine={captureEngine} />
            </GlazeProvider>
        );

        const { container, rerender } = render(canvas(buildMarkerPipeline('uFirst')));

        requireEngine(publishedEngine);
        const element = container.querySelector('canvas');

        act(() => {
            element?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
        });
        rerender(canvas(buildMarkerPipeline('uSecond')));
        expect(publishedEngine).toBeNull();

        mock.faults.onNextCall('createProgram', new Error('restore-boom'));
        act(() => {
            element?.dispatchEvent(new Event('webglcontextrestored'));
        });

        expect(onError).toHaveBeenCalledOnce();
        expect(onError.mock.calls[0]?.[0]).toMatchObject({ phase: 'context-loss' });
        expect(publishedEngine).toBeNull();
        expect(onContextRestored).not.toHaveBeenCalled();
    });

    it('observes the context-loss episode through the loss props while the Engine stays published (C7)', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        installCanvas(createMockWebGl2().gl);
        const onContextLost = vi.fn<() => void>();
        const onContextRestored = vi.fn<() => void>();
        let publishedEngine: Engine | null = null;
        const captureEngine = (engine: Engine | null) => (publishedEngine = engine);
        const { container } = render(
            <GlazeProvider>
                <GlazeCanvas
                    pipeline={EMPTY_PIPELINE}
                    onContextLost={onContextLost}
                    onContextRestored={onContextRestored}
                />
                <EngineReadout onEngine={captureEngine} />
            </GlazeProvider>,
        );
        const firstEngine = requireEngine(publishedEngine);
        const canvas = container.querySelector('canvas');

        act(() => {
            canvas?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
        });
        expect(onContextLost).toHaveBeenCalledOnce();
        expect(onContextRestored).not.toHaveBeenCalled();
        expect(publishedEngine).toBe(firstEngine);

        act(() => {
            canvas?.dispatchEvent(new Event('webglcontextrestored'));
        });
        expect(onContextRestored).toHaveBeenCalledOnce();
        expect(publishedEngine).toBe(firstEngine);
    });

    it('rethrows initialization errors when no onError handler is supplied', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

        installAnimationFrames();
        installCanvas(null);

        render(
            <ErrorBoundary>
                <Harness showCanvas />
            </ErrorBoundary>,
        );

        expect(screen.getByText(/WebGL2/u)).toBeTruthy();
        consoleError.mockRestore();
    });

    it('does not recreate or invalidate for presentation-only and stable-handler changes', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();

        installCanvas(createMockWebGl2().gl);
        const firstOnError = vi.fn<(error: Error) => void>();
        const latestOnError = vi.fn<(error: Error) => void>();
        let publishedEngine: Engine | null = null;
        const captureEngine = (engine: Engine | null) => (publishedEngine = engine);
        const { container, rerender } = render(
            <Harness
                showCanvas
                clock={null}
                pipeline={REVISION_PIPELINE}
                frameUniforms={stableFrameUniforms}
                onError={firstOnError}
                onEngine={captureEngine}
                className="first"
            />,
        );
        const firstEngine = requireEngine(publishedEngine);

        frames.runNext(0);

        rerender(
            <Harness
                showCanvas
                clock={null}
                pipeline={REVISION_PIPELINE}
                frameUniforms={stableFrameUniforms}
                onError={latestOnError}
                onEngine={captureEngine}
                className="latest"
                style={{ display: 'inline-block', width: '50%' }}
            />,
        );

        expect(publishedEngine).toBe(firstEngine);
        expect(frames.pendingCallbackCount).toBe(0);
        const canvas = container.querySelector('canvas');

        expect(canvas?.className).toBe('latest');
        expect(canvas?.style.display).toBe('inline-block');
        expect(canvas?.style.width).toBe('50%');
        expect(canvas?.style.height).toBe('');
    });
});

describe('GlazeCanvas default style (#27)', () => {
    it('defaults to touch-action none and lets a supplied style replace it entirely', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        installCanvas(createMockWebGl2().gl);

        const { container, rerender } = render(
            <GlazeProvider>
                <GlazeCanvas pipeline={EMPTY_PIPELINE} />
            </GlazeProvider>,
        );
        const canvas = container.querySelector('canvas');

        expect(canvas?.style.touchAction).toBe('none');
        expect(canvas?.style.display).toBe('block');

        rerender(
            <GlazeProvider>
                <GlazeCanvas
                    pipeline={EMPTY_PIPELINE}
                    style={{ display: 'inline-block', width: '50%' }}
                />
            </GlazeProvider>,
        );
        expect(canvas?.style.touchAction).toBe('');
        expect(canvas?.style.display).toBe('inline-block');
    });
});

describe('GlazeCanvas fault routing (#23)', () => {
    it('routes an asynchronous zero-buffer resize fault to the nearest error boundary', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        const mock = createMockWebGl2();
        const canvasHarness = installCanvas(mock.gl);
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

        render(
            <ErrorBoundary>
                <Harness
                    showCanvas
                    pipeline={{
                        resources: [{ id: 'field', canvasMatched: true, wrap: 'clamp' }],
                        passes: [],
                    }}
                />
            </ErrorBoundary>,
        );
        Object.assign(mock.gl, { drawingBufferWidth: 0, drawingBufferHeight: 0 });

        act(() => canvasHarness.triggerResize());

        expect(screen.getByText(/positive drawing buffer, got 0x0/u)).toBeTruthy();
        consoleError.mockRestore();
    });

    it('pauses without a secondary zero-buffer resize fault or ErrorBoundary crash when context is lost', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        const mock = createMockWebGl2();
        const canvasHarness = installCanvas(mock.gl);
        let publishedEngine: Engine | null = null;

        render(
            <ErrorBoundary>
                <GlazeProvider clock={null}>
                    <GlazeCanvas
                        pipeline={{
                            resources: [{ id: 'field', canvasMatched: true, wrap: 'clamp' }],
                            passes: [],
                        }}
                    />
                    <EngineReadout
                        onEngine={(engine) => {
                            publishedEngine = engine;
                        }}
                    />
                </GlazeProvider>
            </ErrorBoundary>,
        );
        expect(publishedEngine).not.toBeNull();
        Object.assign(mock.gl, {
            drawingBufferWidth: 0,
            drawingBufferHeight: 0,
            isContextLost: () => true,
        });

        act(() => canvasHarness.triggerResize());

        // C2: the Engine stays published across the pause; no resize fault surfaces.
        expect(publishedEngine).not.toBeNull();
        expect(screen.queryByText(/positive drawing buffer/iu)).toBeNull();
        expect(screen.queryByText('WebGL context lost.')).toBeNull();
    });

    it('pauses on context loss without throwing into the nearest error boundary and recovers on restore', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();

        installCanvas(createMockWebGl2().gl);
        const { container } = render(
            <ErrorBoundary>
                <Harness showCanvas />
            </ErrorBoundary>,
        );
        const canvas = container.querySelector('canvas');

        expect(canvas).not.toBeNull();

        act(() => {
            canvas?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
        });

        expect(screen.queryByText('WebGL context lost.')).toBeNull();
        expect(container.querySelector('canvas')).toBe(canvas);
        expect(frames.pendingCallbackCount).toBe(0);

        act(() => {
            canvas?.dispatchEvent(new Event('webglcontextrestored'));
        });

        expect(frames.pendingCallbackCount).toBeGreaterThan(0);
    });

    it('observes a frame fault exactly once through onError without throwing out of RAF (C12/C14)', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();

        installCanvas(createMockWebGl2().gl);
        const onError = vi.fn<(fault: GlazeFault) => void>();
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

        render(
            <Harness
                showCanvas
                onError={onError}
                frameUniforms={() => {
                    throw new Error('frame-boom');
                }}
            />,
        );

        expect(() => frames.runNext(0)).not.toThrow();
        expect(onError).toHaveBeenCalledOnce();
        expect(onError.mock.calls[0]?.[0]).toMatchObject({ phase: 'frame' });
        expect(consoleError).toHaveBeenCalledWith(
            'GlazeCanvas frame fault.',
            expect.objectContaining({ message: 'frame-boom' }),
        );
    });

    it('parks a frame fault without onError and rethrows it at render to the error boundary (C12)', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();

        installCanvas(createMockWebGl2().gl);
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

        render(
            <ErrorBoundary>
                <Harness
                    showCanvas
                    frameUniforms={() => {
                        throw new Error('frame-boom');
                    }}
                />
            </ErrorBoundary>,
        );

        act(() => {
            expect(() => frames.runNext(0)).not.toThrow();
        });

        expect(screen.getByText('frame-boom')).toBeTruthy();
        expect(frames.pendingCallbackCount).toBe(0);
        expect(consoleError).toHaveBeenCalledWith(
            'GlazeCanvas frame fault.',
            expect.objectContaining({ message: 'frame-boom' }),
        );
    });

    it('recovers from a parked fault after an error-boundary retry without rethrowing (I8)', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();

        installCanvas(createMockWebGl2().gl);
        vi.spyOn(console, 'error').mockImplementation(() => {});
        let publishedEngine: Engine | null = null;

        const { rerender } = render(
            <RetryProbe retry={0} onEngine={(engine) => (publishedEngine = engine)} />,
        );

        act(() => {
            frames.runNext(0);
        });

        expect(screen.getByText('frame-boom')).toBeTruthy();

        // The retry remounts the canvas below the (same) provider: the engine publishes again and
        // the parked fault never rethrows, whatever the canvas instance's own state was.
        rerender(<RetryProbe retry={1} onEngine={(engine) => (publishedEngine = engine)} />);

        expect(screen.getByText('mounted')).toBeTruthy();
        expect(publishedEngine).not.toBeNull();
        act(() => {
            expect(() => frames.runNext(16)).not.toThrow();
        });
        expect(screen.getByText('mounted')).toBeTruthy();
    });

    it('keeps the DEV fault log silent when DEV is off while onError still observes (C14)', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();

        installCanvas(createMockWebGl2().gl);
        const onError = vi.fn<(fault: GlazeFault) => void>();
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

        vi.stubEnv('DEV', false);

        render(
            <Harness
                showCanvas
                onError={onError}
                frameUniforms={() => {
                    throw new Error('frame-boom');
                }}
            />,
        );

        expect(() => frames.runNext(0)).not.toThrow();

        expect(onError).toHaveBeenCalledOnce();
        expect(consoleError).not.toHaveBeenCalled();
    });

    it('terminates a cleanup fault in onError and the DEV log without throwing at unmount (C13/C14)', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        const mock = createMockWebGl2();

        installCanvas(mock.gl);
        const onError = vi.fn<(error: Error) => void>();
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { unmount } = render(<Harness showCanvas onError={onError} />);

        mock.faults.onNextCall('deleteVertexArray', new Error('dispose-boom'));
        expect(() => unmount()).not.toThrow();

        expect(onError).toHaveBeenCalledOnce();
        expect(onError.mock.calls[0]?.[0]).toMatchObject({
            phase: 'cleanup',
            errors: [
                expect.objectContaining({
                    errors: [expect.objectContaining({ message: 'dispose-boom' })],
                }),
            ],
        });
        expect(consoleError).toHaveBeenCalledWith(
            'GlazeCanvas cleanup fault.',
            expect.objectContaining({ message: 'PipelineRuntime disposal failed.' }),
        );
    });

    it('swallows a throwing cleanup fault handler so unmount never throws (C13)', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        const mock = createMockWebGl2();

        installCanvas(mock.gl);
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
        const onError = vi.fn<(error: Error) => void>(() => {
            throw new Error('handler-boom');
        });
        const { unmount } = render(<Harness showCanvas onError={onError} />);

        mock.faults.onNextCall('deleteVertexArray', new Error('dispose-boom'));
        expect(() => unmount()).not.toThrow();

        expect(onError).toHaveBeenCalledOnce();
        expect(consoleError).toHaveBeenCalledWith(
            'GlazeCanvas cleanup fault handler failed.',
            expect.objectContaining({ message: 'handler-boom' }),
        );
    });

    it('DEV-logs a cleanup fault when no onError handler is provided (C13)', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        const mock = createMockWebGl2();

        installCanvas(mock.gl);
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { unmount } = render(<Harness showCanvas />);

        mock.faults.onNextCall('deleteVertexArray', new Error('dispose-boom'));
        expect(() => unmount()).not.toThrow();

        expect(consoleError).toHaveBeenCalledWith(
            'GlazeCanvas cleanup fault.',
            expect.objectContaining({ message: 'PipelineRuntime disposal failed.' }),
        );
    });

    it('routes a frame fault to the latest onError handler with phase frame', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();

        installCanvas(createMockWebGl2().gl);
        const first = vi.fn<(error: Error) => void>();
        const latest = vi.fn<(error: Error) => void>();
        let fail = false;
        const { rerender } = render(
            <Harness
                showCanvas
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
                showCanvas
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
        expect(latest).toHaveBeenCalledOnce();
        expect(latest.mock.calls[0]?.[0]).toMatchObject({ phase: 'frame' });
    });
});
