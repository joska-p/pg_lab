import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Engine } from '../core/engine/Engine.ts';
import { GlazeFault, flattenErrors, toError } from '../core/errors.ts';
import { useEngineStore, useGlazeControllers } from './hooks.ts';
import type { GlazeCanvasProps } from './types.ts';

const UNSTABLE_PIPELINE_WARNING =
    'GlazeCanvas received a new `pipeline` identity across renders. Keep the `pipeline` prop ' +
    'referentially stable (module-level constant or memoized value) to avoid recreating the ' +
    'Engine on every render.';

/** True when the canvas's WebGL context exists and is currently lost (WebGL2 `isContextLost`). */
function hasLostContext(canvas: HTMLCanvasElement): boolean {
    return canvas.getContext('webgl2')?.isContextLost() ?? false;
}

/** Unwraps nested disposal aggregates so every underlying cleanup failure is reported once. */
function flattenAllErrors(value: unknown): Error[] {
    return value instanceof AggregateError
        ? value.errors.flatMap((error) => flattenAllErrors(error))
        : [toError(value)];
}

/**
 * Thin React adapter over `Engine`. Claims the single canvas slot in the provider's store on mount,
 * owns the `ResizeObserver` (layout policy is a React concern; the Engine owns only the GL
 * context), constructs → starts → publishes one Engine, and unpublishes → disposes it on unmount.
 * Controllers come from `<GlazeProvider>`.
 */
export function GlazeCanvas(props: GlazeCanvasProps) {
    const { pipeline, frameUniforms, onError, onContextLost, onContextRestored, className, style } =
        props;
    const { clock, uniforms, view, pointer } = useGlazeControllers();
    const engineStore = useEngineStore();
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const engineRef = useRef<Engine | null>(null);
    const [unhandledFault, setUnhandledFault] = useState<GlazeFault | null>(null);

    const onErrorRef = useRef(onError);
    const onContextLostRef = useRef(onContextLost);
    const onContextRestoredRef = useRef(onContextRestored);
    const frameUniformsRef = useRef(frameUniforms);
    const previousPipelineRef = useRef(pipeline);
    useLayoutEffect(() => {
        const hasFrameUniformsChanged = frameUniformsRef.current !== frameUniforms;
        onErrorRef.current = onError;
        onContextLostRef.current = onContextLost;
        onContextRestoredRef.current = onContextRestored;
        frameUniformsRef.current = frameUniforms;
        if (hasFrameUniformsChanged) {
            engineRef.current?.invalidate();
        }
    });

    useEffect(() => {
        if (previousPipelineRef.current !== pipeline) {
            if (import.meta.env.DEV) {
                console.warn(UNSTABLE_PIPELINE_WARNING);
            }
            previousPipelineRef.current = pipeline;
        }
        const canvas = canvasRef.current;
        if (!canvas) {
            return;
        }

        const claim = engineStore.claim();
        let released = false;
        const releaseClaim = (): void => {
            if (released) {
                return;
            }
            released = true;
            engineStore.release(claim);
        };

        const reportFault = (fault: GlazeFault): void => {
            const handler = onErrorRef.current ?? setUnhandledFault;
            handler(fault);
        };

        // A throw out of an effect cleanup has no observable recipient (C13): a cleanup fault ends
        // in `onError` when provided, else a DEV log, and never throws.
        const reportCleanupFault = (errors: readonly Error[]): void => {
            const first = errors[0];
            if (!first) {
                return;
            }
            const fault = new GlazeFault('setup', first, errors.slice(1));
            const handler = onErrorRef.current;
            if (handler) {
                handler(fault);
                return;
            }
            if (import.meta.env.DEV) {
                console.error('GlazeCanvas disposal failed.', ...errors);
            }
        };

        const createCanvasEngine = (): Engine | null => {
            try {
                return new Engine({
                    canvas,
                    pipeline,
                    uniforms,
                    clock,
                    view,
                    pointer,
                    frameUniforms: (context) => frameUniformsRef.current?.(context),
                    // The Engine owns both loss listeners and survives restoration (ADR 0003): the
                    // facade only forwards the observation props.
                    onError: reportFault,
                    onContextLost: () => onContextLostRef.current?.(),
                    onContextRestored: () => onContextRestoredRef.current?.(),
                });
            } catch (error) {
                const fault =
                    error instanceof GlazeFault
                        ? error
                        : new GlazeFault('construction', toError(error));
                reportFault(fault);
                return null;
            }
        };

        // Assigned by `startAndPublishEngine`; invoked by the effect cleanup so a replay
        // (StrictMode) or unmount disconnects the observer and disposes the live Engine.
        let disposeMountedEngine: (() => Error[]) | null = null;
        let pendingRestore: (() => void) | null = null;

        const startAndPublishEngine = (engine: Engine): boolean => {
            let resizeObserver: ResizeObserver | null = null;
            const cleanup = (): Error[] => {
                if (engineRef.current === engine) {
                    engineRef.current = null;
                }
                const errors: Error[] = [];
                const attempt = (step: () => void): void => {
                    try {
                        step();
                    } catch (error) {
                        errors.push(...flattenAllErrors(error));
                    }
                };
                attempt(() => engineStore.unpublish(engine));
                attempt(() => resizeObserver?.disconnect());
                attempt(() => engine.dispose());
                return errors;
            };

            try {
                resizeObserver = new ResizeObserver(() => {
                    engine.resize();
                });
                resizeObserver.observe(canvas);
                engine.start();
                engineStore.publish(engine);
                engineRef.current = engine;
                disposeMountedEngine = cleanup;
                return true;
            } catch (error) {
                const cleanupErrors = cleanup();
                const fault = new GlazeFault('setup', error, [
                    ...flattenErrors(error).slice(1),
                    ...cleanupErrors,
                ]);
                reportFault(fault);
                return false;
            }
        };

        const mountCurrentPipeline = (): boolean => {
            const engine = createCanvasEngine();
            return engine !== null && startAndPublishEngine(engine);
        };

        if (hasLostContext(canvas)) {
            // F4/C8: never construct an Engine on a lost context. Keep this effect's pending
            // pipeline and mount it when the context is restored.
            const mountOnRestore = (): void => {
                canvas.removeEventListener('webglcontextrestored', mountOnRestore);
                pendingRestore = null;
                if (mountCurrentPipeline()) {
                    onContextRestoredRef.current?.();
                }
            };
            canvas.addEventListener('webglcontextrestored', mountOnRestore);
            pendingRestore = mountOnRestore;
        } else if (!mountCurrentPipeline()) {
            return releaseClaim;
        }

        return () => {
            if (pendingRestore) {
                canvas.removeEventListener('webglcontextrestored', pendingRestore);
                pendingRestore = null;
            }
            const cleanup = disposeMountedEngine;
            disposeMountedEngine = null;
            const errors = cleanup ? cleanup() : [];
            releaseClaim();
            if (errors.length > 0) {
                reportCleanupFault(errors);
            }
        };
    }, [
        pipeline,
        uniforms,
        clock,
        view,
        pointer,
        engineStore,
        onErrorRef,
        onContextLostRef,
        onContextRestoredRef,
        frameUniformsRef,
    ]);

    if (unhandledFault) {
        throw unhandledFault;
    }

    return (
        <canvas
            ref={canvasRef}
            className={className}
            style={
                style ?? { display: 'block', width: '100%', height: '100%', touchAction: 'none' }
            }
        />
    );
}
