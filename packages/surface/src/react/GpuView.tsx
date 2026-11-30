import React, { useEffect, useRef } from 'react';

import { GpuSurface } from '../gpu/GpuSurface';
import type { Program } from '../gpu/Program';
import type { ShaderError } from '../gpu/ShaderError';
import type { UniformValue } from '../gpu/types';
import {
    createGpuViewFrameState,
    invalidateGpuViewFrame,
    renderGpuViewFrame,
} from './gpuViewFrame';
import type { GpuViewRenderArgs } from './gpuViewFrame';
import { useLatest } from './useLatest';
import { useNodeResource } from './useNodeResource';
import { usePlaybackStore } from './usePlayback';

export type { GpuViewRenderArgs };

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
     * Additional uniforms (on top of the auto-injected `iResolution`, `iTime`, etc.). Called only
     * on frames that are actually drawn; return a fresh object.
     */
    uniforms?: (surface: GpuSurface) => Record<string, UniformValue>;
    /**
     * Custom frame render pass. When provided, replaces `surface.renderProgram(program,
     * extraUniforms)`. Useful for multi-pass offscreen pipelines (e.g. post-processing ping-pong).
     */
    renderFrame?: (args: GpuViewRenderArgs) => void;
    /**
     * Render key owned by the shell. When it changes, the shell draws once; when it stays the same,
     * the draw is skipped. When omitted, every frame is drawn.
     */
    renderKey?: unknown;
    /** Optional key comparator. When omitted, the shell uses `Object.is`. */
    isSameRenderKey?: (previous: unknown, next: unknown) => boolean;
    /**
     * Called when the shader fails to compile or link (`ShaderError`), or `undefined` after a
     * successful recompilation.
     */
    onShaderError?: (error: ShaderError | undefined) => void;
    /** Called once, right after the GpuSurface is created — the right place for one-time setup. */
    onMount?: (surface: GpuSurface) => void;
    /** Called each frame, before the draw and before `uniforms` — even when the draw is skipped. */
    onFrame?: (surface: GpuSurface) => void;
    /** Called when the WebGL context is restored. */
    onContextRestored?: (surface: GpuSurface) => void;
    className?: string;
    style?: React.CSSProperties;
}

/**
 * GpuView — additive GPU facade. It keeps the same runtime ownership as `GpuCanvas` but moves the
 * draw decision into the shell through `renderKey`.
 */
export function GpuView({
    fragmentShader,
    uniforms,
    renderFrame,
    renderKey,
    isSameRenderKey,
    onShaderError,
    onMount,
    onFrame,
    onContextRestored,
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

    const uniformsRef = useLatest(uniforms);
    const renderFrameRef = useLatest(renderFrame);
    const renderKeyRef = useLatest(renderKey);
    const isSameRenderKeyRef = useLatest(isSameRenderKey);
    const onShaderErrorRef = useLatest(onShaderError);
    const onMountRef = useLatest(onMount);
    const onFrameRef = useLatest(onFrame);
    const onContextRestoredRef = useLatest(onContextRestored);

    const programRef = useRef<Program | null>(null);
    const frameStateRef = useRef(createGpuViewFrameState());

    useEffect(() => {
        if (!surface) {
            return;
        }
        onMountRef.current?.(surface);
    }, [surface, onMountRef]);

    useEffect(() => {
        if (!surface) {
            return;
        }

        return surface.onContextRestored((s) => {
            invalidateGpuViewFrame(frameStateRef.current);
            onContextRestoredRef.current?.(s);
        });
    }, [surface, onContextRestoredRef]);

    useEffect(() => {
        if (!surface) {
            return;
        }

        const result = surface.tryCreateProgram(fragmentShader);

        if (result.ok) {
            programRef.current?.destroy();
            programRef.current = result.program;
            invalidateGpuViewFrame(frameStateRef.current);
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
            invalidateGpuViewFrame(frameStateRef.current);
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
            onFrameRef.current?.(s);

            renderGpuViewFrame({
                surface: s,
                program: programRef.current,
                state: frameStateRef.current,
                renderKey: renderKeyRef.current,
                isSameRenderKey: isSameRenderKeyRef.current,
                uniforms: uniformsRef.current,
                renderFrame: renderFrameRef.current,
            });
        });
    }, [surface, uniformsRef, renderFrameRef, renderKeyRef, isSameRenderKeyRef, onFrameRef]);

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
