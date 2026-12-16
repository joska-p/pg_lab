import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Engine } from '../core/engine/Engine.ts';
import type { EngineStore } from '../core/engine/EngineStore.ts';
import { GlazeFault, flattenErrors, toError } from '../core/errors.ts';
import { useEngineStore, useGlazeControllers } from './hooks.ts';
import type { GlazeCanvasProps } from './types.ts';

const canvasOwners = new WeakMap<EngineStore, symbol>();

function toCleanupFault(errors: readonly Error[]): GlazeFault {
    const pending: unknown =
        errors.length === 1 ? errors[0] : new AggregateError(errors, 'GlazeCanvas cleanup failed.');
    return new GlazeFault('setup', toError(pending), flattenErrors(pending));
}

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
        let activeCleanup: ((releaseOwner: boolean) => Error[]) | null = null;

        const releaseOwnership = (): void => {
            if (canvasOwners.get(engineStore) === owner) {
                canvasOwners.delete(engineStore);
            }
        };

        const reportFault = (fault: GlazeFault, asyncErrors: boolean): void => {
            if (onErrorRef.current) {
                onErrorRef.current(fault);
                return;
            }
            if (asyncErrors) {
                setUnhandledFault(fault);
                return;
            }
            throw fault;
        };

        const runActiveCleanup = (releaseOwner: boolean, asyncErrors: boolean): boolean => {
            const cleanup = activeCleanup;
            activeCleanup = null;
            if (!cleanup) {
                if (releaseOwner) {
                    releaseOwnership();
                }
                return true;
            }
            const errors = cleanup(releaseOwner);
            if (errors.length === 0) {
                return true;
            }
            reportFault(toCleanupFault(errors), asyncErrors);
            return false;
        };

        const createCanvasEngine = (
            asyncErrors: boolean,
            releaseOwnerOnFailure: boolean,
        ): Engine | null => {
            try {
                const createdEngine = new Engine({
                    canvas,
                    pipeline,
                    uniforms,
                    clock,
                    view,
                    pointer,
                    frameUniforms: (context) => frameUniformsRef.current?.(context),
                    onContextLost: () => {
                        if (disposed) {
                            return;
                        }
                        if (engineRef.current === createdEngine) {
                            engineRef.current = null;
                        }
                        engineStore.unpublish(createdEngine);
                    },
                    onError: (fault) => {
                        const handler = onErrorRef.current ?? setUnhandledFault;
                        handler(fault);
                    },
                });
                return createdEngine;
            } catch (error) {
                if (releaseOwnerOnFailure) {
                    releaseOwnership();
                }
                const fault =
                    error instanceof GlazeFault
                        ? error
                        : new GlazeFault('construction', toError(error));
                reportFault(fault, asyncErrors);
                return null;
            }
        };

        const startAndPublishEngine = (
            engine: Engine,
            asyncErrors: boolean,
            releaseOwnerOnFailure: boolean,
        ): boolean => {
            let resizeObserver: ResizeObserver | null = null;
            const cleanup = (releaseOwner: boolean): Error[] => {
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
                if (releaseOwner) {
                    releaseOwnership();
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
                const cleanupErrors = cleanup(releaseOwnerOnFailure);
                activeCleanup = null;
                const fault = new GlazeFault('setup', error, [
                    ...flattenErrors(error).slice(1),
                    ...cleanupErrors,
                ]);
                reportFault(fault, asyncErrors);
                return false;
            }
        };

        const mountEngine = ({
            asyncErrors,
            releaseOwnerOnFailure,
        }: {
            readonly asyncErrors: boolean;
            readonly releaseOwnerOnFailure: boolean;
        }): boolean => {
            if (disposed || !runActiveCleanup(false, asyncErrors)) {
                return false;
            }
            const engine = createCanvasEngine(asyncErrors, releaseOwnerOnFailure);
            if (!engine) {
                return false;
            }
            return startAndPublishEngine(engine, asyncErrors, releaseOwnerOnFailure);
        };

        if (!mountEngine({ asyncErrors: false, releaseOwnerOnFailure: true })) {
            return;
        }

        const handleContextRestored = (): void => {
            mountEngine({ asyncErrors: true, releaseOwnerOnFailure: false });
        };
        canvas.addEventListener('webglcontextrestored', handleContextRestored);

        return () => {
            disposed = true;
            canvas.removeEventListener('webglcontextrestored', handleContextRestored);
            runActiveCleanup(true, false);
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
