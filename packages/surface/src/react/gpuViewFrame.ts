import type { GpuSurface } from '../gpu/GpuSurface';
import type { Program } from '../gpu/Program';
import type { UniformValue } from '../gpu/types';

export interface GpuViewRenderArgs {
    surface: GpuSurface;
    program: Program;
    uniforms?: Record<string, UniformValue>;
}

export interface GpuViewFrameState {
    renderedProgram: Program | null;
    renderedKey: unknown;
    hasRenderedKey: boolean;
    forceDraw: boolean;
}

export interface GpuViewFrameParams {
    surface: GpuSurface;
    program: Program | null;
    state: GpuViewFrameState;
    renderKey?: unknown;
    isSameRenderKey?: (previous: unknown, next: unknown) => boolean;
    uniforms?: (surface: GpuSurface) => Record<string, UniformValue>;
    renderFrame?: (args: GpuViewRenderArgs) => void;
}

export function createGpuViewFrameState(): GpuViewFrameState {
    return {
        renderedProgram: null,
        renderedKey: undefined,
        hasRenderedKey: false,
        forceDraw: false,
    };
}

export function invalidateGpuViewFrame(state: GpuViewFrameState): void {
    state.forceDraw = true;
}

function isSameKey(
    previous: unknown,
    next: unknown,
    isSameRenderKey: ((previous: unknown, next: unknown) => boolean) | undefined,
): boolean {
    if (isSameRenderKey) {
        return isSameRenderKey(previous, next);
    }

    return Object.is(previous, next);
}

/**
 * Decides whether to draw a frame and executes it. The shell owns the draw decision: a frame is
 * drawn when forced (mount/reset/restore), when the program was never drawn, or when the render key
 * changed. When no render key is provided, every frame is drawn.
 */
export function renderGpuViewFrame({
    surface,
    program,
    state,
    renderKey,
    isSameRenderKey,
    uniforms,
    renderFrame,
}: GpuViewFrameParams): void {
    if (!program) {
        return;
    }

    const keyChanged =
        renderKey === undefined
            ? true
            : !state.hasRenderedKey || !isSameKey(state.renderedKey, renderKey, isSameRenderKey);
    const shouldDraw = state.forceDraw || program !== state.renderedProgram || keyChanged;

    if (!shouldDraw) {
        return;
    }

    const extraUniforms = uniforms?.(surface);
    if (renderFrame) {
        renderFrame({ surface, program, uniforms: extraUniforms });
    } else {
        surface.renderProgram(program, extraUniforms);
    }

    state.renderedProgram = program;
    state.renderedKey = renderKey;
    state.hasRenderedKey = renderKey !== undefined;
    state.forceDraw = false;
}
