import { useEffect, useLayoutEffect, useRef } from 'react';

import { Engine } from '../core/engine/Engine.ts';
import { GlazeFault, flattenErrors, toError } from '../core/errors.ts';
import { useEngineStore, useGlazeControllers } from './hooks.ts';
import type { GlazeCanvasProps } from './types.ts';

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

    const onErrorRef = useRef(onError);
    const frameUniformsRef = useRef(frameUniforms);
    useLayoutEffect(() => {
        onErrorRef.current = onError;
        frameUniformsRef.current = frameUniforms;
    });

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) {
            return;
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
                onError: (fault) => {
                    const handler = onErrorRef.current;
                    if (!handler) {
                        throw fault;
                    }
                    handler(fault);
                },
            });
        } catch (error) {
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

        try {
            engineStore.publish(engine);
        } catch (error) {
            const fault = new GlazeFault('setup', toError(error), flattenErrors(error));
            if (onErrorRef.current) {
                onErrorRef.current(fault);
            } else {
                throw fault;
            }
        }

        const resizeObserver = new ResizeObserver(() => {
            engine.resize();
        });
        resizeObserver.observe(canvas);

        engine.start();

        return () => {
            let pending: unknown;
            try {
                engineStore.clear();
            } catch (error) {
                pending = error;
            }
            try {
                resizeObserver.disconnect();
                engine.dispose();
            } catch (error) {
                pending ??= error;
            }
            if (pending !== undefined) {
                const fault = new GlazeFault('setup', toError(pending), flattenErrors(pending));
                if (onErrorRef.current) {
                    onErrorRef.current(fault);
                } else {
                    throw fault;
                }
            }
        };
    }, [pipeline, uniforms, clock, view, pointer, engineStore, onErrorRef, frameUniformsRef]);

    return (
        <canvas
            ref={canvasRef}
            className={className}
            style={style ?? { display: 'block', width: '100%', height: '100%' }}
        />
    );
}
