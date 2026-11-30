import { describe, expect, it, vi } from 'vite-plus/test';

import type { GpuSurface } from '../gpu/GpuSurface';
import type { Program } from '../gpu/Program';
import {
    createGpuViewFrameState,
    invalidateGpuViewFrame,
    renderGpuViewFrame,
} from './gpuViewFrame';

function createFakeSurface(): { surface: GpuSurface; renderProgram: ReturnType<typeof vi.fn> } {
    const renderProgram = vi.fn();
    return { surface: { renderProgram } as unknown as GpuSurface, renderProgram };
}

function fakeProgram(name = 'prog'): Program {
    return { name } as unknown as Program;
}

describe('renderGpuViewFrame', () => {
    it('does nothing when program is null', () => {
        const { surface, renderProgram } = createFakeSurface();
        const state = createGpuViewFrameState();

        renderGpuViewFrame({ surface, program: null, state, renderKey: 1 });

        expect(renderProgram).not.toHaveBeenCalled();
        expect(state.renderedProgram).toBeNull();
    });

    it('draws when there is no render key', () => {
        const { surface, renderProgram } = createFakeSurface();
        const state = createGpuViewFrameState();
        const program = fakeProgram();

        renderGpuViewFrame({ surface, program, state });
        renderGpuViewFrame({ surface, program, state });

        expect(renderProgram).toHaveBeenCalledTimes(2);
    });

    it('draws once for the same render key and skips until it changes', () => {
        const { surface, renderProgram } = createFakeSurface();
        const state = createGpuViewFrameState();
        const program = fakeProgram();
        const uniforms = vi.fn(() => ({ u: 1 }));

        renderGpuViewFrame({ surface, program, state, renderKey: 'k1', uniforms });
        renderGpuViewFrame({ surface, program, state, renderKey: 'k1', uniforms });
        renderGpuViewFrame({ surface, program, state, renderKey: 'k2', uniforms });

        expect(renderProgram).toHaveBeenCalledTimes(2);
        expect(uniforms).toHaveBeenCalledTimes(2);
    });

    it('forces one redraw after invalidation even when the key is unchanged', () => {
        const { surface } = createFakeSurface();
        const state = createGpuViewFrameState();
        const program = fakeProgram();
        const renderFrame = vi.fn();

        renderGpuViewFrame({ surface, program, state, renderKey: 1, renderFrame });
        renderGpuViewFrame({ surface, program, state, renderKey: 1, renderFrame });

        invalidateGpuViewFrame(state);
        renderGpuViewFrame({ surface, program, state, renderKey: 1, renderFrame });

        expect(renderFrame).toHaveBeenCalledTimes(2);
    });

    it('forces one redraw when the program changes even when the key is unchanged', () => {
        const { surface, renderProgram } = createFakeSurface();
        const state = createGpuViewFrameState();

        renderGpuViewFrame({ surface, program: fakeProgram('a'), state, renderKey: 'same' });
        renderGpuViewFrame({ surface, program: fakeProgram('b'), state, renderKey: 'same' });

        expect(renderProgram).toHaveBeenCalledTimes(2);
        expect(state.renderedProgram).toEqual({ name: 'b' });
    });

    it('uses isSameRenderKey when provided', () => {
        const { surface, renderProgram } = createFakeSurface();
        const state = createGpuViewFrameState();
        const program = fakeProgram();

        const isSameRenderKey = (a: unknown, b: unknown) =>
            (a as { id: string }).id === (b as { id: string }).id;

        renderGpuViewFrame({
            surface,
            program,
            state,
            renderKey: { id: 'a', version: 1 },
            isSameRenderKey,
        });
        renderGpuViewFrame({
            surface,
            program,
            state,
            renderKey: { id: 'a', version: 2 },
            isSameRenderKey,
        });
        renderGpuViewFrame({
            surface,
            program,
            state,
            renderKey: { id: 'b', version: 2 },
            isSameRenderKey,
        });

        expect(renderProgram).toHaveBeenCalledTimes(2);
    });

    it('passes uniforms and renderFrame args on draw', () => {
        const { surface, renderProgram } = createFakeSurface();
        const state = createGpuViewFrameState();
        const program = fakeProgram();
        const renderFrame = vi.fn();

        renderGpuViewFrame({
            surface,
            program,
            state,
            renderKey: 1,
            uniforms: () => ({ u_time: 1 }),
            renderFrame,
        });

        expect(renderFrame).toHaveBeenCalledWith({
            surface,
            program,
            uniforms: { u_time: 1 },
        });
        expect(renderProgram).not.toHaveBeenCalled();
    });

    it('does not evaluate uniforms when draw is skipped', () => {
        const { surface } = createFakeSurface();
        const state = createGpuViewFrameState();
        const program = fakeProgram();
        const uniforms = vi.fn(() => ({ u: 1 }));

        renderGpuViewFrame({ surface, program, state, renderKey: 7, uniforms });
        renderGpuViewFrame({ surface, program, state, renderKey: 7, uniforms });

        expect(uniforms).toHaveBeenCalledTimes(1);
    });
});
