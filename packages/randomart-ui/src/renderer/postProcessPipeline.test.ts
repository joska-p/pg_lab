import type { Program, GpuSurface } from '@repo/surface/react/GpuCanvas';
import { describe, expect, it, vi } from 'vite-plus/test';

import type { PostProcessEffectId } from '../postProcessing/effects';
import { createPostProcessPipeline, getActivePostProcessPasses } from './postProcessPipeline';

function createFakePair() {
    const pair = {
        width: 100,
        height: 100,
        read: { texture: { id: 'read' } },
        write: { texture: { id: 'write' } },
        resize: vi.fn((width: number, height: number) => {
            pair.width = width;
            pair.height = height;
        }),
        swap: vi.fn(() => {
            const read = pair.read;
            pair.read = pair.write;
            pair.write = read;
        }),
        destroy: vi.fn(),
    };
    return pair;
}

function createFakeSurface() {
    const pair = createFakePair();
    const programs = new Map<string, { id: string }>();
    const calls: string[] = [];
    const createTargetPair = vi.fn(() => pair);
    const createProgram = vi.fn((fragmentShader: string) => {
        const program = { id: fragmentShader };
        programs.set(fragmentShader, program);
        return program;
    });

    const surface = {
        deviceWidth: 100,
        deviceHeight: 100,
        width: 100,
        height: 100,
        dpr: 1,
        clock: { time: 0 },
        createTargetPair,
        createProgram,
        renderTo: vi.fn((_target, program) => {
            calls.push(`renderTo:${(program as { id: string }).id}`);
        }),
        renderProgram: vi.fn((program) => {
            calls.push(`renderProgram:${(program as { id: string }).id}`);
        }),
    };

    return {
        surface: surface as unknown as GpuSurface,
        pair,
        calls,
        createTargetPair,
        createProgram,
    };
}

describe('postProcessPipeline', () => {
    it('returns active passes in execution order', () => {
        const active: Partial<Record<PostProcessEffectId, boolean>> = {
            smax: true,
            grain: true,
        };

        expect(getActivePostProcessPasses(active).map((pass) => pass.id)).toEqual([
            'grain',
            'smax',
        ]);
    });

    it('renders base program directly when no post-process is active', () => {
        const pipeline = createPostProcessPipeline();
        const { surface, calls, createTargetPair } = createFakeSurface();
        const base = { id: 'base' } as unknown as Program;

        pipeline.render({ surface, program: base, uniforms: { iTime: 1 }, activeEffects: {} });

        expect(calls).toEqual(['renderProgram:base']);
        expect(createTargetPair).not.toHaveBeenCalled();
    });

    it('renders base to offscreen, runs intermediate passes, then final pass to screen', () => {
        const pipeline = createPostProcessPipeline();
        const { surface, calls, createTargetPair, createProgram } = createFakeSurface();
        const base = { id: 'base' } as unknown as Program;
        const active: Partial<Record<PostProcessEffectId, boolean>> = {
            grain: true,
            smax: true,
        };

        pipeline.render({ surface, program: base, uniforms: { iTime: 1 }, activeEffects: active });

        expect(createTargetPair).toHaveBeenCalledTimes(1);
        expect(createProgram).toHaveBeenCalledTimes(2);
        expect(calls).toEqual([
            'renderTo:base',
            expect.stringMatching(/^renderTo:.*hash\(pixel\)/s),
            expect.stringMatching(/^renderProgram:.*ra_smax/s),
        ]);
    });

    it('resizes the target pair when surface device size changes', () => {
        const pipeline = createPostProcessPipeline();
        const { surface, pair } = createFakeSurface();
        const base = { id: 'base' } as unknown as Program;
        const active: Partial<Record<PostProcessEffectId, boolean>> = { grain: true };

        pipeline.render({ surface, program: base, activeEffects: active });
        (surface as unknown as { deviceWidth: number }).deviceWidth = 200;
        (surface as unknown as { deviceHeight: number }).deviceHeight = 150;
        pipeline.render({ surface, program: base, activeEffects: active });

        expect(pair.resize).toHaveBeenNthCalledWith(1, 200, 150);
    });

    it('recreates resources when surface instance changes and destroys old pair', () => {
        const pipeline = createPostProcessPipeline();
        const first = createFakeSurface();
        const second = createFakeSurface();
        const base = { id: 'base' } as unknown as Program;
        const active: Partial<Record<PostProcessEffectId, boolean>> = { grain: true };

        pipeline.render({ surface: first.surface, program: base, activeEffects: active });
        pipeline.render({ surface: second.surface, program: base, activeEffects: active });

        expect(first.pair.destroy).toHaveBeenCalledTimes(1);
        expect(second.createTargetPair).toHaveBeenCalledTimes(1);
        expect(second.pair.destroy).not.toHaveBeenCalled();
    });

    it('destroy releases owned resources', () => {
        const pipeline = createPostProcessPipeline();
        const { surface, pair } = createFakeSurface();
        const base = { id: 'base' } as unknown as Program;

        pipeline.render({ surface, program: base, activeEffects: { grain: true } });
        pipeline.destroy();

        expect(pair.destroy).toHaveBeenCalledTimes(1);
    });
});
