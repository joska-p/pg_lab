import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Engine } from '../core/engine/Engine.ts';
import type { EngineStore } from '../core/engine/EngineStore.ts';
import { GlazeFault, flattenErrors, toError } from '../core/errors.ts';
import { useEngineStore, useGlazeControllers } from './hooks.ts';
import type { GlazeCanvasProps } from './types.ts';

const canvasOwners = new WeakMap<EngineStore, symbol>();

/**
 * Thin React adapter over `Engine`. Controllers come from `<GlazeProvider>`; the canvas owns its
 * `Engine` instance and publishes it to the provider's store so controls can read it via
 * `useEngine`.
 */
export function GlazeCanvas(props: GlazeCanvasProps) {
    const { pipeline, frameUniforms, onError, className, style } = props;
    const { clock, uniforms, view, pointer } = useGlazeControllers();
    const engineStore = useEngineStore();
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const engineRef = useRef<Engine | null>(null);
    const [unhandledFault, setUnhandledFault] = useState<GlazeFault | null>(null);

    const onErrorRef = useRef(onError);
    const frameUniformsRef = useRef(frameUniforms);
    useLayoutEffect(() => {
        const hasFrameUniformsChanged = frameUniformsRef.current !== frameUniforms;
        onErrorRef.current = onError;
        frameUniformsRef.current = frameUniforms;
        if (hasFrameUniformsChanged) {
            engineRef.current?.invalidate();
        }
    });

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) {
            return;
        }

        if (canvasOwners.has(engineStore)) {
            throw new Error('A GlazeProvider supports at most one GlazeCanvas.');
        }
        const owner = Symbol('GlazeCanvas');
        canvasOwners.set(engineStore, owner);

        let disposed = false;
        let activeCleanup: ((releaseOwner?: boolean) => Error[]) | null = null;

        const reportError = (fault: GlazeFault, isAsync: boolean): void => {
            if (onErrorRef.current) {
                onErrorRef.current(fault);
                return;
            }
            if (isAsync) {
                setUnhandledFault(fault);
                return;
            }
            throw fault;
        };

        const mountEngine = (isRestoration: boolean): boolean => {
            if (disposed) {
                return false;
            }
            if (activeCleanup) {
                const previousErrors = activeCleanup(false);
                activeCleanup = null;
                if (previousErrors.length > 0) {
                    const pending: unknown =
                        previousErrors.length === 1
                            ? previousErrors[0]
                            : new AggregateError(previousErrors, 'GlazeCanvas cleanup failed.');
                    reportError(
                        new GlazeFault('setup', toError(pending), flattenErrors(pending)),
                        isRestoration,
                    );
                }
            }

            let engine: Engine;
            try {
                engine = new Engine({
                    canvas,
                    pipeline,
                    uniforms,
                    clock,
                    view,
                    pointer,
                    frameUniforms: (context) => frameUniformsRef.current?.(context),
                    onContextLost: () => {
                        if (!disposed) {
                            if (engineRef.current === engine) {
                                engineRef.current = null;
                            }
                            engineStore.unpublish(engine);
                        }
                    },
                    onError: (fault) => {
                        const handler = onErrorRef.current ?? setUnhandledFault;
                        handler(fault);
                    },
                });
            } catch (error) {
                if (!isRestoration && canvasOwners.get(engineStore) === owner) {
                    canvasOwners.delete(engineStore);
                }
                const fault =
                    error instanceof GlazeFault
                        ? error
                        : new GlazeFault('construction', toError(error));
                reportError(fault, isRestoration);
                return false;
            }

            let resizeObserver: ResizeObserver | null = null;
            const cleanup = (releaseOwner = true): Error[] => {
                if (engineRef.current === engine) {
                    engineRef.current = null;
                }
                const errors: Error[] = [];
                const attempt = (step: () => void): void => {
                    try {
                        step();
                    } catch (error) {
                        errors.push(toError(error));
                    }
                };
                attempt(() => engineStore.unpublish(engine));
                attempt(() => resizeObserver?.disconnect());
                attempt(() => engine.dispose());
                if (releaseOwner && canvasOwners.get(engineStore) === owner) {
                    canvasOwners.delete(engineStore);
                }
                return errors;
            };
            activeCleanup = cleanup;

            try {
                resizeObserver = new ResizeObserver(() => {
                    engine.resize();
                });
                resizeObserver.observe(canvas);
                engine.start();
                engineStore.publish(engine);
                engineRef.current = engine;
                return true;
            } catch (error) {
                const cleanupErrors = cleanup(!isRestoration);
                activeCleanup = null;
                const fault = new GlazeFault('setup', error, [
                    ...flattenErrors(error).slice(1),
                    ...cleanupErrors,
                ]);
                reportError(fault, isRestoration);
                return false;
            }
        };

        if (!mountEngine(false)) {
            return;
        }

        const handleContextRestored = (): void => {
            mountEngine(true);
        };
        canvas.addEventListener('webglcontextrestored', handleContextRestored);

        return () => {
            disposed = true;
            canvas.removeEventListener('webglcontextrestored', handleContextRestored);
            const cleanupErrors = activeCleanup?.(true) ?? [];
            activeCleanup = null;
            if (canvasOwners.get(engineStore) === owner) {
                canvasOwners.delete(engineStore);
            }
            if (cleanupErrors.length > 0) {
                const pending: unknown =
                    cleanupErrors.length === 1
                        ? cleanupErrors[0]
                        : new AggregateError(cleanupErrors, 'GlazeCanvas cleanup failed.');
                const fault = new GlazeFault('setup', toError(pending), flattenErrors(pending));
                if (onErrorRef.current) {
                    onErrorRef.current(fault);
                } else {
                    throw fault;
                }
            }
        };
    }, [pipeline, uniforms, clock, view, pointer, engineStore, onErrorRef, frameUniformsRef]);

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
