import { describe, expect, it, vi } from 'vite-plus/test';

import type { GpuSurface } from '../gpu/GpuSurface';
import type { Program } from '../gpu/Program';
import { createGpuViewFrameState, invalidateGpuViewFrame, runGpuViewFrame } from './gpuViewFrame';
import type { GpuViewFrameApi, GpuViewFrameFacts, GpuViewFramePlan } from './gpuViewFrame';

function fakeProgram(name = 'prog'): Program {
    return { name } as unknown as Program;
}

function createHarness() {
    const renderProgram = vi.fn();
    const clock = {
        time: 0,
        deltaTime: 0,
        play: vi.fn(),
        pause: vi.fn(),
        reset: vi.fn(),
        update: vi.fn(),
    };
    const surface = {
        width: 800,
        height: 600,
        dpr: 1,
        clock,
        renderProgram,
    } as unknown as GpuSurface;

    return { surface, renderProgram, clock };
}

type Sampler = (frame: GpuViewFrameFacts, api: GpuViewFrameApi) => GpuViewFramePlan | null;

describe('runGpuViewFrame', () => {
    it('draws on Clock changes by default and skips while the Clock is frozen', () => {
        const { surface, renderProgram, clock } = createHarness();
        const state = createGpuViewFrameState();
        const program = fakeProgram();

        runGpuViewFrame({ surface, program, state });
        runGpuViewFrame({ surface, program, state });
        clock.time = 1;
        runGpuViewFrame({ surface, program, state });

        expect(renderProgram).toHaveBeenCalledTimes(2);
    });

    it('runs the sampler every Frame but evaluates uniforms only on a drawn Frame', () => {
        const { surface, renderProgram } = createHarness();
        const state = createGpuViewFrameState();
        const program = fakeProgram();
        const sampler = vi.fn<Sampler>(() => ({
            revision: ['same'],
            uniforms: () => ({ u: 1 }),
        }));
        const uniforms = vi.fn(() => ({ u: 1 }));

        sampler.mockImplementation(() => ({
            revision: ['same'],
            uniforms,
        }));

        runGpuViewFrame({ surface, program, state, sample: sampler });
        runGpuViewFrame({ surface, program, state, sample: sampler });

        expect(sampler).toHaveBeenCalledTimes(2);
        expect(uniforms).toHaveBeenCalledTimes(1);
        expect(renderProgram).toHaveBeenCalledTimes(1);
    });

    it('draws once for the same revision and again when a caller input changes', () => {
        const { surface, renderProgram } = createHarness();
        const state = createGpuViewFrameState();
        const program = fakeProgram();
        let version = 0;
        const sample: Sampler = () => ({ revision: [version] });

        runGpuViewFrame({ surface, program, state, sample });
        runGpuViewFrame({ surface, program, state, sample });
        version = 1;
        runGpuViewFrame({ surface, program, state, sample });
        runGpuViewFrame({ surface, program, state, sample });

        expect(renderProgram).toHaveBeenCalledTimes(2);
    });

    it('settles after a mutable input changes without a React render', () => {
        const { surface, renderProgram } = createHarness();
        const state = createGpuViewFrameState();
        const program = fakeProgram();
        let cameraVersion = 0;
        const sample: Sampler = () => ({ revision: [cameraVersion] });

        runGpuViewFrame({ surface, program, state, sample });
        cameraVersion = 1;
        runGpuViewFrame({ surface, program, state, sample });
        runGpuViewFrame({ surface, program, state, sample });

        expect(renderProgram).toHaveBeenCalledTimes(2);
    });

    it('forces exactly one redraw after a lifecycle cause', () => {
        const { surface, renderProgram } = createHarness();
        const state = createGpuViewFrameState();
        const program = fakeProgram();
        const sample: Sampler = () => ({ revision: ['same'] });

        runGpuViewFrame({ surface, program, state, sample });
        invalidateGpuViewFrame(state, 'restore');
        runGpuViewFrame({ surface, program, state, sample });
        runGpuViewFrame({ surface, program, state, sample });

        expect(renderProgram).toHaveBeenCalledTimes(2);
    });

    it('coalesces queued causes and an invalidate issued by the sampler into one draw', () => {
        const { surface, renderProgram } = createHarness();
        const state = createGpuViewFrameState();
        const program = fakeProgram();
        let invalidated = false;
        const sample: Sampler = (_frame, api) => {
            if (!invalidated) {
                api.invalidate('external');
                invalidated = true;
            }
            return { revision: ['same'] };
        };

        invalidateGpuViewFrame(state, 'reset');
        invalidateGpuViewFrame(state, 'restore');
        runGpuViewFrame({ surface, program, state, sample });
        runGpuViewFrame({ surface, program, state, sample });

        expect(renderProgram).toHaveBeenCalledTimes(1);
    });

    it('detects a Surface resize the caller never declared', () => {
        const { surface, renderProgram } = createHarness();
        const state = createGpuViewFrameState();
        const program = fakeProgram();
        const sample: Sampler = () => ({ revision: ['same'] });

        runGpuViewFrame({ surface, program, state, sample });
        (surface as { width: number }).width = 801;
        runGpuViewFrame({ surface, program, state, sample });
        runGpuViewFrame({ surface, program, state, sample });

        expect(renderProgram).toHaveBeenCalledTimes(2);
    });

    it('forces a draw when the compiled program changes', () => {
        const { surface, renderProgram } = createHarness();
        const state = createGpuViewFrameState();
        const first = fakeProgram('a');
        const second = fakeProgram('b');
        const sample: Sampler = () => ({ revision: ['same'] });

        runGpuViewFrame({ surface, program: first, state, sample });
        runGpuViewFrame({ surface, program: second, state, sample });

        expect(renderProgram).toHaveBeenCalledTimes(2);
    });

    it('uses the render thunk and skips uniforms when nothing changed', () => {
        const { surface, renderProgram } = createHarness();
        const state = createGpuViewFrameState();
        const program = fakeProgram();
        const render = vi.fn();
        const uniforms = vi.fn(() => ({ u: 1 }));
        const sample: Sampler = () => ({ revision: ['same'], uniforms, render });

        runGpuViewFrame({ surface, program, state, sample });
        runGpuViewFrame({ surface, program, state, sample });

        expect(render).toHaveBeenCalledTimes(1);
        expect(uniforms).toHaveBeenCalledTimes(1);
        expect(renderProgram).not.toHaveBeenCalled();
    });

    it('keeps the cause queued while the sampler is not ready', () => {
        const { surface, renderProgram } = createHarness();
        const state = createGpuViewFrameState();
        const program = fakeProgram();
        let ready = false;
        const sample: Sampler = () => (ready ? { revision: ['ready'] } : null);

        invalidateGpuViewFrame(state, 'restore');
        runGpuViewFrame({ surface, program, state, sample });
        expect(renderProgram).not.toHaveBeenCalled();

        ready = true;
        runGpuViewFrame({ surface, program, state, sample });
        expect(renderProgram).toHaveBeenCalledTimes(1);
    });

    it('does not commit a failed draw, so the next Frame retries', () => {
        const { surface, renderProgram } = createHarness();
        const state = createGpuViewFrameState();
        const program = fakeProgram();
        const sample: Sampler = () => ({ revision: ['same'] });

        renderProgram.mockImplementationOnce(() => {
            throw new Error('draw failed');
        });

        expect(() => runGpuViewFrame({ surface, program, state, sample })).toThrow('draw failed');
        runGpuViewFrame({ surface, program, state, sample });

        expect(renderProgram).toHaveBeenCalledTimes(2);
    });
});
