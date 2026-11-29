import React, { useEffect, useRef } from 'react';

import { GpuSurface } from '../gpu/GpuSurface';
import type { Program } from '../gpu/Program';
import type { ShaderError } from '../gpu/ShaderError';
import { createGpuViewFrameState, invalidateGpuViewFrame, runGpuViewFrame } from './gpuViewFrame';
import { useLatest } from './useLatest';
import { useNodeResource } from './useNodeResource';
import { usePlaybackStore } from './usePlayback';

export type {
    GpuViewFrameApi,
    GpuViewFrameCause,
    GpuViewFrameFacts,
    GpuViewFramePlan,
    GpuViewFrameSampler,
    GpuViewRenderArgs,
} from './gpuViewFrame';
import type { GpuViewFrameSampler } from './gpuViewFrame';

export interface GpuViewProps extends Omit<
    React.CanvasHTMLAttributes<HTMLCanvasElement>,
    'style' | 'className'
> {
    /**
     * Fragment shader source — Shadertoy syntax: `void mainImage(out vec4 fragColor, in vec2
     * fragCoord)`
     *
     * Legacy `void main()` shaders are also accepted.
     */
    fragmentShader: string;
    /**
     * Pulls this Scene's live inputs once per Frame and declares what should be drawn. Called on
     * every Frame, even when the draw is skipped. Omit for an animated Scene: the Surface Clock
     * time then drives the draw.
     */
    frame?: GpuViewFrameSampler;
    /**
     * Called when the shader fails to compile or link (`ShaderError`), or `undefined` after a
     * successful recompilation.
     */
    onShaderError?: (error: ShaderError | undefined) => void;
    className?: string;
    style?: React.CSSProperties;
}

/**
 * GpuView — additive GPU facade. The shell owns the drawn-frame state; a Scene only declares the
 * inputs that make its image stale through `frame`.
 */
export function GpuView({
    fragmentShader,
    frame,
    onShaderError,
    className,
    style,
    ...canvasProps
}: GpuViewProps): React.ReactElement {
    const playbackStore = usePlaybackStore();
    const playbackStoreRef = useLatest(playbackStore);

    const { ref, resource: surface } = useNodeResource((canvas: HTMLCanvasElement) => {
        const s = new GpuSurface(canvas);
        if (!playbackStoreRef.current.isPlaying) {
            s.clock.pause();
        }
        return s;
    });

    const frameRef = useLatest(frame);
    const onShaderErrorRef = useLatest(onShaderError);

    const programRef = useRef<Program | null>(null);
    const frameStateRef = useRef(createGpuViewFrameState());

    useEffect(() => {
        if (!surface) {
            return;
        }

        invalidateGpuViewFrame(frameStateRef.current, 'mount');
    }, [surface]);

    useEffect(() => {
        if (!surface) {
            return;
        }

        return surface.onContextRestored(() => {
            invalidateGpuViewFrame(frameStateRef.current, 'restore');
        });
    }, [surface]);

    useEffect(() => {
        if (!surface) {
            return;
        }

        const result = surface.tryCreateProgram(fragmentShader);

        if (result.ok) {
            programRef.current?.destroy();
            programRef.current = result.program;
            invalidateGpuViewFrame(frameStateRef.current, 'swap');
            onShaderErrorRef.current?.(undefined);
        } else {
            if (onShaderErrorRef.current) {
                onShaderErrorRef.current(result.error);
            } else {
                console.error('GpuView shader compilation error:', result.error);
            }
        }
    }, [surface, fragmentShader, onShaderErrorRef]);

    useEffect(() => {
        if (!surface) {
            return;
        }

        if (playbackStore.isPlaying) {
            surface.clock.play();
        } else {
            surface.clock.pause();
        }

        const unsubState = playbackStore.subscribe(() => {
            if (playbackStore.isPlaying) {
                surface.clock.play();
            } else {
                surface.clock.pause();
            }
        });

        const unsubReset = playbackStore.onReset(() => {
            surface.clock.reset();
            invalidateGpuViewFrame(frameStateRef.current, 'reset');
        });

        return () => {
            unsubState();
            unsubReset();
        };
    }, [surface, playbackStore]);

    useEffect(() => {
        if (!surface) {
            return;
        }

        return surface.onFrame((s) => {
            runGpuViewFrame({
                surface: s,
                program: programRef.current,
                state: frameStateRef.current,
                sample: frameRef.current,
            });
        });
    }, [surface, frameRef]);

    return (
        <canvas
            ref={ref}
            className={className}
            style={{
                display: 'block',
                width: '100%',
                height: '100%',
                touchAction: 'none',
                ...style,
            }}
            {...canvasProps}
        />
    );
}
