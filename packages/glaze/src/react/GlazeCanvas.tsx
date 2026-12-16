import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Engine } from '../core/engine/Engine.ts';
import type { EngineStore } from '../core/engine/EngineStore.ts';
import { GlazeFault, flattenErrors, toError } from '../core/errors.ts';
import { useEngineStore, useGlazeControllers } from './hooks.ts';
import type { GlazeCanvasProps } from './types.ts';

const canvasOwners = new WeakMap<EngineStore, symbol>();

function reportContextLoss(
    fault: GlazeFault,
    handler: ((fault: GlazeFault) => void) | undefined,
    cleanup: () => Error[],
): void {
    let pending: unknown;
    try {
        if (!handler) {
            throw fault;
        }
        handler(fault);
    } catch (error) {
        pending = error;
    }
    const cleanupErrors = cleanup();
    if (pending !== undefined) {
        if (cleanupErrors.length > 0) {
            throw new AggregateError(
                [toError(pending), ...cleanupErrors],
                'Context-loss reporting and cleanup failed.',
            );
        }
        throw toError(pending);
    }
    if (cleanupErrors.length > 0) {
        throw new AggregateError(cleanupErrors, 'Context-loss cleanup failed.');
    }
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

        let cleanupCanvas: ((releaseOwner?: boolean) => Error[]) | null = null;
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
                onError: (fault) => {
                    const handler = onErrorRef.current ?? setUnhandledFault;
                    if (fault.phase !== 'context-loss') {
                        handler(fault);
                        return;
                    }

                    reportContextLoss(fault, handler, () => cleanupCanvas?.(false) ?? []);
                },
            });
        } catch (error) {
            canvasOwners.delete(engineStore);
            const fault =
                error instanceof GlazeFault
                    ? error
                    : new GlazeFault('construction', toError(error));
            if (onErrorRef.current) {
                onErrorRef.current(fault);
            } else {
                throw fault;
            }
            return;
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
        cleanupCanvas = cleanup;

        try {
            resizeObserver = new ResizeObserver(() => {
                engine.resize();
            });
            resizeObserver.observe(canvas);
            engine.start();
            engineStore.publish(engine);
            engineRef.current = engine;
        } catch (error) {
            const cleanupErrors = cleanup();
            const fault = new GlazeFault('setup', error, [
                ...flattenErrors(error).slice(1),
                ...cleanupErrors,
            ]);
            if (onErrorRef.current) {
                onErrorRef.current(fault);
            } else {
                throw fault;
            }
            return;
        }

        return () => {
            const cleanupErrors = cleanup();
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
