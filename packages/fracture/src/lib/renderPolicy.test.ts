import type { GpuSurface } from '@repo/surface/gpu/GpuSurface';
import type { Program } from '@repo/surface/gpu/Program';
import {
    createGpuViewFrameState,
    invalidateGpuViewFrame,
    renderGpuViewFrame,
} from '@repo/surface/react/gpuViewFrame';
import { describe, expect, it, vi } from 'vite-plus/test';

import {
    createFractalRenderKey,
    isSameFractalRenderKey,
    readFractalRenderInputs,
} from './renderPolicy';
import type { FractalRenderInputs } from './renderPolicy';

function createHarness() {
    const renderProgram = vi.fn();
    const surface = { renderProgram } as unknown as GpuSurface;
    const program = { name: 'fractal' } as unknown as Program;
    const uniforms = vi.fn(() => ({ u_iterationBase: 70 }));
    const state = createGpuViewFrameState();
    let live: FractalRenderInputs = {
        params: { iterationBase: 70 },
        cameraVersion: 0,
        width: 800,
        height: 600,
    };

    const draw = () =>
        renderGpuViewFrame({
            surface,
            program,
            state,
            renderKey: createFractalRenderKey(live),
            isSameRenderKey: (previous) => isSameFractalRenderKey(previous, live),
            uniforms,
        });

    const setLive = (patch: Partial<FractalRenderInputs>) => {
        live = { ...live, ...patch };
    };

    return { renderProgram, uniforms, draw, setLive, state };
}

describe('fractal render policy', () => {
    it('reads the camera version and canvas size into live inputs', () => {
        const params = { iterationBase: 70 };
        const camera = { getVersion: () => 5 };

        expect(readFractalRenderInputs(params, camera, { width: 640, height: 480 })).toEqual({
            params,
            cameraVersion: 5,
            width: 640,
            height: 480,
        });
    });

    it('snapshots the declared inputs into a render key', () => {
        const params = { iterationBase: 70 };

        expect(
            createFractalRenderKey({ params, cameraVersion: 2, width: 800, height: 600 }),
        ).toEqual({
            params,
            cameraVersion: 2,
            width: 800,
            height: 600,
        });
    });

    it('keeps the same key while every input is unchanged', () => {
        const params = { iterationBase: 70 };
        const live: FractalRenderInputs = { params, cameraVersion: 2, width: 800, height: 600 };

        expect(
            isSameFractalRenderKey(createFractalRenderKey(live), {
                params,
                cameraVersion: 2,
                width: 800,
                height: 600,
            }),
        ).toBe(true);
    });

    it('detects params, camera version and canvas size changes', () => {
        const params = { iterationBase: 70 };
        const key = createFractalRenderKey({ params, cameraVersion: 2, width: 800, height: 600 });

        expect(
            isSameFractalRenderKey(key, {
                params: { iterationBase: 70 },
                cameraVersion: 2,
                width: 800,
                height: 600,
            }),
        ).toBe(false);
        expect(
            isSameFractalRenderKey(key, { params, cameraVersion: 3, width: 800, height: 600 }),
        ).toBe(false);
        expect(
            isSameFractalRenderKey(key, { params, cameraVersion: 2, width: 801, height: 600 }),
        ).toBe(false);
        expect(
            isSameFractalRenderKey(key, { params, cameraVersion: 2, width: 800, height: 601 }),
        ).toBe(false);
    });

    it('draws once through the shell seam and skips unchanged frames', () => {
        const { renderProgram, uniforms, draw } = createHarness();

        draw();
        draw();
        draw();

        expect(renderProgram).toHaveBeenCalledTimes(1);
        expect(uniforms).toHaveBeenCalledTimes(1);
    });

    it('draws again when the camera version, size or params change', () => {
        const { renderProgram, draw, setLive } = createHarness();

        draw();
        expect(renderProgram).toHaveBeenCalledTimes(1);

        setLive({ cameraVersion: 1 });
        draw();
        expect(renderProgram).toHaveBeenCalledTimes(2);

        setLive({ width: 801 });
        draw();
        expect(renderProgram).toHaveBeenCalledTimes(3);

        setLive({ height: 601 });
        draw();
        expect(renderProgram).toHaveBeenCalledTimes(4);

        setLive({ params: { iterationBase: 71 } });
        draw();
        expect(renderProgram).toHaveBeenCalledTimes(5);
    });

    it('forces one redraw after invalidation even when every input is unchanged', () => {
        const { renderProgram, draw, state } = createHarness();

        draw();
        draw();
        invalidateGpuViewFrame(state);
        draw();

        expect(renderProgram).toHaveBeenCalledTimes(2);
    });
});
