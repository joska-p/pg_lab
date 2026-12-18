import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Engine } from '../core/engine/Engine.ts';
import type { EngineStore } from '../core/engine/EngineStore.ts';
import { GlazeFault, flattenErrors, toError } from '../core/errors.ts';
import { useEngineStore, useGlazeControllers } from './hooks.ts';
import type { GlazeCanvasProps } from './types.ts';

const canvasOwners = new WeakMap<EngineStore, symbol>();

const UNSTABLE_PIPELINE_WARNING =
    'GlazeCanvas received a new `pipeline` identity across renders. Keep the `pipeline` prop ' +
    'referentially stable (module-level constant or memoized value) to avoid recreating the ' +
    'Engine on every render.';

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
    const previousPipelineRef = useRef(pipeline);
    useLayoutEffect(() => {
        const hasFrameUniformsChanged = frameUniformsRef.current !== frameUniforms;
        onErrorRef.current = onError;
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

        if (canvasOwners.has(engineStore)) {
            throw new Error('A GlazeProvider supports at most one GlazeCanvas.');
        }
        const owner = Symbol('GlazeCanvas');
        canvasOwners.set(engineStore, owner);

        const releaseOwnership = (): void => {
            if (canvasOwners.get(engineStore) === owner) {
                canvasOwners.delete(engineStore);
            }
        };

        const createCanvasEngine = (): Engine | null => {
            try {
                const createdEngine = new Engine({
                    canvas,
                    pipeline,
                    uniforms,
                    clock,
                    view,
                    pointer,
                    frameUniforms: (context) => frameUniformsRef.current?.(context),
                    // The Engine owns both loss listeners and survives restoration (ADR 0003): the
                    // facade only observes; identity and publication are untouched by a loss.
                    onError: (fault) => {
                        const handler = onErrorRef.current ?? setUnhandledFault;
                        handler(fault);
                    },
                });
                return createdEngine;
            } catch (error) {
                releaseOwnership();
                const fault =
                    error instanceof GlazeFault
                        ? error
                        : new GlazeFault('construction', toError(error));
                const handler = onErrorRef.current ?? setUnhandledFault;
                handler(fault);
                return null;
            }
        };

        // Assigned by `startAndPublishEngine`; invoked by the effect cleanup so a replay
        // (StrictMode) or unmount disconnects the observer and disposes the live Engine.
        let disposeMountedEngine: (() => Error[]) | null = null;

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
                        errors.push(toError(error));
                    }
                };
                attempt(() => engineStore.unpublish(engine));
                attempt(() => resizeObserver?.disconnect());
                attempt(() => engine.dispose());
                releaseOwnership();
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
                const handler = onErrorRef.current ?? setUnhandledFault;
                handler(fault);
                return false;
            }
        };

        const engine = createCanvasEngine();
        if (!engine || !startAndPublishEngine(engine)) {
            return;
        }

        return () => {
            const cleanup = disposeMountedEngine;
            disposeMountedEngine = null;
            if (!cleanup) {
                releaseOwnership();
                return;
            }
            const errors = cleanup();
            if (errors.length > 0) {
                // A throw out of an effect cleanup has no observable recipient (C13): DEV log only.
                // Wave 3 owns the formal cleanup-fault terminal.
                console.error('GlazeCanvas disposal failed.', ...errors);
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
