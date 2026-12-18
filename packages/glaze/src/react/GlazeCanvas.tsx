import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Engine } from '../core/engine/Engine.ts';
import { GlazeFault, flattenErrors, toError } from '../core/errors.ts';
import { useEngineStore, useGlazeControllers } from './hooks.ts';
import type { GlazeCanvasProps } from './types.ts';

const UNSTABLE_PIPELINE_WARNING =
    'GlazeCanvas received a new `pipeline` identity across renders. Keep the `pipeline` prop referentially stable (module-level constant or memoized value) to avoid recreating the Engine on every render.';

/** A cleanup fault carries the aggregated disposal failures of one unmount/recreation. */
function createCleanupFault(errors: readonly Error[]): GlazeFault | null {
    const first = errors[0];

    if (!first) {
        return null;
    }

    return new GlazeFault('cleanup', first, errors.slice(1));
}

/** DEV diagnostics alongside the official observation channel (C14, ADR 0004). */
function logFaultInDev(fault: GlazeFault): void {
    if (!import.meta.env.DEV) {
        return;
    }

    console.error(`GlazeCanvas ${fault.phase} fault.`, ...fault.errors);
}

/** Rewraps a restore-time failure as the `'context-loss'` fault (I3). */
function toContextLossFault(error: unknown): GlazeFault {
    if (error instanceof GlazeFault) {
        const first = error.errors[0];

        return first
            ? new GlazeFault('context-loss', first, error.errors.slice(1))
            : new GlazeFault('context-loss', error);
    }

    return new GlazeFault('context-loss', error, flattenErrors(error).slice(1));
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
    // Loss state observed from the mounted Engine: the facade never touches the GL context.
    const contextLostRef = useRef(false);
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

        const owner = engineStore.claim();
        let released = false;

        const releaseOwnership = (): void => {
            if (released) {
                return;
            }

            released = true;
            engineStore.release(owner);
        };

        const reportFault = (fault: GlazeFault): void => {
            logFaultInDev(fault);
            const handler = onErrorRef.current ?? setUnhandledFault;

            handler(fault);
        };

        // A throw out of an effect cleanup has no observable recipient (C13): a cleanup fault is
        // delivered to `onError` when provided — alongside the DEV log (C14) — and never throws.
        const reportCleanupFault = (errors: readonly Error[]): void => {
            const fault = createCleanupFault(errors);

            if (!fault) {
                return;
            }

            logFaultInDev(fault);
            const handler = onErrorRef.current;

            if (!handler) {
                return;
            }

            try {
                handler(fault);
            } catch (error) {
                if (import.meta.env.DEV) {
                    console.error(
                        'GlazeCanvas cleanup fault handler failed.',
                        ...flattenErrors(error),
                    );
                }
            }
        };

        const createCanvasEngine = (restoration: boolean): Engine | null => {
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
                    onContextLost: () => {
                        contextLostRef.current = true;
                        onContextLostRef.current?.();
                    },
                    onContextRestored: () => {
                        contextLostRef.current = false;
                        onContextRestoredRef.current?.();
                    },
                });
            } catch (error) {
                if (restoration) {
                    reportFault(toContextLossFault(error));
                } else {
                    const fault =
                        error instanceof GlazeFault
                            ? error
                            : new GlazeFault('construction', toError(error));

                    reportFault(fault);
                }

                return null;
            }
        };

        // Assigned by `startAndPublishEngine`; invoked by the effect cleanup so a replay
        // (StrictMode) or unmount disconnects the observer and disposes the live Engine.
        let disposeMountedEngine: (() => Error[]) | null = null;
        let pendingRestore: (() => void) | null = null;

        const startAndPublishEngine = (engine: Engine, restoration: boolean): boolean => {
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
                        errors.push(...flattenErrors(error));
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
                setUnhandledFault(null);
                engineRef.current = engine;
                disposeMountedEngine = cleanup;

                return true;
            } catch (error) {
                const cleanupErrors = cleanup();
                const fault = new GlazeFault(restoration ? 'context-loss' : 'setup', error, [
                    ...flattenErrors(error).slice(1),
                    ...cleanupErrors,
                ]);

                reportFault(fault);

                return false;
            }
        };

        const mountCurrentPipeline = (restoration: boolean): boolean => {
            const engine = createCanvasEngine(restoration);

            return engine !== null && startAndPublishEngine(engine, restoration);
        };

        if (contextLostRef.current) {
            // F4/C8: never construct an Engine on a lost context. Keep this effect's pending
            // pipeline and mount it when the context is restored.
            const mountOnRestore = (): void => {
                canvas.removeEventListener('webglcontextrestored', mountOnRestore);
                pendingRestore = null;

                if (mountCurrentPipeline(true)) {
                    contextLostRef.current = false;
                    onContextRestoredRef.current?.();
                }
            };

            canvas.addEventListener('webglcontextrestored', mountOnRestore);
            pendingRestore = mountOnRestore;
        } else if (!mountCurrentPipeline(false)) {
            releaseOwnership();

            return;
        }

        return () => {
            if (pendingRestore) {
                canvas.removeEventListener('webglcontextrestored', pendingRestore);
                pendingRestore = null;
            }

            const cleanup = disposeMountedEngine;

            disposeMountedEngine = null;
            const errors = cleanup ? cleanup() : [];

            releaseOwnership();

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
