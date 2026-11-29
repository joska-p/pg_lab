import type { ShaderError } from '@repo/surface/react/GpuCanvas';
import { GpuCanvas } from '@repo/surface/react/GpuCanvas';
import * as stylex from '@stylexjs/stylex';
import { useEffect, useRef } from 'react';

import type { PostProcessEffectId } from '../postProcessing/effects';
import { createPostProcessPipeline } from '../renderer/postProcessPipeline';
import { needsRender } from '../renderer/renderGate';
import type { RenderKey } from '../renderer/renderGate';
import { getActiveEffectsKey } from '../stores/postProcessingStore';
import type { SurfaceClock } from '../surfaceClock';
import { attachSurfaceClock, detachSurfaceClock } from '../surfaceClock';

interface RandomArtCanvasProps {
    /** Fragment shader source code (Shadertoy image shader) from randomart-core. */
    fragmentShader: string;
    /** True when the shader is animated (uses iTime/ra_phase). Defaults to true. */
    animated?: boolean;
    /** Active post-processing effects. */
    activeEffects?: Readonly<Partial<Record<PostProcessEffectId, boolean>>>;
    /**
     * Callback invoked whenever shader compilation succeeds (null/undefined) or fails
     * (ShaderError).
     */
    onShaderError?: (error: ShaderError | null | undefined) => void;
    /** Live clock ref filled by mount and cleared on unmount. */
    clockRef: { current: SurfaceClock | null };
}

const styles = stylex.create({
    parentContainer: {
        containerType: 'size',
        width: '100%',
        height: '100%',
        display: 'flex',
        alignSelf: 'center',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    canva: {
        aspectRatio: '1 / 1',
        width: '100%',
        height: 'auto',
        maxWidth: '100%',
        maxHeight: '100%',
        '@container (orientation: landscape)': {
            width: 'auto',
            height: '100%',
        },
    },
});

/**
 * Thin adapter around @repo/surface GpuCanvas for randomart. `iTime` is the surface clock time;
 * `ra_phase()` scales it inside the shader. Lazy rendering: still/paused/static costs no GPU time.
 * The drawing buffer is not preserved; export re-renders offscreen.
 *
 * A newly installed program is always drawn once by GpuCanvas, independently of `shouldRender`, so
 * changing the shader appears even while the clock is paused.
 *
 * `shouldRender` records the key it approves before the draw happens. The only way a draw is
 * skipped after approval is a lost WebGL context, and `onContextRestored` resets `lastRenderRef` so
 * the next frame redraws. Keep that reset in place if this gate changes.
 */
export function RandomArtCanvas({
    fragmentShader,
    animated = true,
    activeEffects,
    onShaderError,
    clockRef,
}: RandomArtCanvasProps) {
    const lastRenderRef = useRef<RenderKey | null>(null);
    const pipelineRef = useRef<ReturnType<typeof createPostProcessPipeline> | null>(null);
    if (pipelineRef.current === null) {
        pipelineRef.current = createPostProcessPipeline();
    }

    useEffect(() => {
        return () => {
            pipelineRef.current?.destroy();
            pipelineRef.current = null;
        };
    }, []);

    useEffect(() => {
        return () => {
            detachSurfaceClock(clockRef);
        };
    }, [clockRef]);

    return (
        <div {...stylex.props(styles.parentContainer)}>
            <div {...stylex.props(styles.canva)}>
                <GpuCanvas
                    fragmentShader={fragmentShader}
                    shouldRender={(surface) => {
                        const postProcess = activeEffects ? getActiveEffectsKey(activeEffects) : '';
                        const key: RenderKey = {
                            time: surface.clock.time,
                            width: surface.width,
                            height: surface.height,
                            dpr: surface.dpr,
                            animated,
                            postProcess,
                        };
                        const render = needsRender(lastRenderRef.current, key);

                        if (render) {
                            lastRenderRef.current = key;
                        }

                        return render;
                    }}
                    renderFrame={({ surface, program, uniforms }) => {
                        pipelineRef.current?.render({
                            surface,
                            program,
                            uniforms,
                            activeEffects,
                        });
                    }}
                    onShaderError={onShaderError}
                    onMount={(surface) => {
                        attachSurfaceClock(clockRef, surface);
                    }}
                    onContextRestored={() => {
                        lastRenderRef.current = null;
                    }}
                />
            </div>
        </div>
    );
}
