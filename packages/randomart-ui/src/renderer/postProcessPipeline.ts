import type { TargetPair } from '@repo/surface/gpu/TargetPair';
import type { UniformValue } from '@repo/surface/gpu/types';
import type { Program, GpuSurface } from '@repo/surface/react/GpuCanvas';

import { POST_PROCESS_EFFECTS } from '../postProcessing/effects';
import type { PostProcessEffectId } from '../postProcessing/effects';

export interface PostProcessPass {
    readonly id: PostProcessEffectId;
    readonly fragmentShader: string;
}

export interface PostProcessPipeline {
    render(args: {
        surface: GpuSurface;
        program: Program;
        uniforms?: Record<string, UniformValue>;
        activeEffects?: Readonly<Partial<Record<PostProcessEffectId, boolean>>>;
    }): void;
    destroy(): void;
}

interface PipelineResources {
    surface: GpuSurface;
    pair: TargetPair;
    programs: Map<PostProcessEffectId, Program>;
}

export function getActivePostProcessPasses(
    activeEffects?: Readonly<Partial<Record<PostProcessEffectId, boolean>>>,
): readonly PostProcessPass[] {
    return POST_PROCESS_EFFECTS.filter((effect) => activeEffects?.[effect.id] === true)
        .sort((a, b) => a.order - b.order)
        .map((effect) => ({ id: effect.id, fragmentShader: effect.fragmentShader }));
}

function syncPair(pair: TargetPair, width: number, height: number): void {
    if (pair.width !== width || pair.height !== height) {
        pair.resize(width, height);
    }
}

export function createPostProcessPipeline(): PostProcessPipeline {
    let resources: PipelineResources | null = null;

    const ensureResources = (surface: GpuSurface): PipelineResources => {
        if (!resources || resources.surface !== surface) {
            resources?.pair.destroy();
            resources?.programs.clear();
            resources = {
                surface,
                pair: surface.createTargetPair(surface.deviceWidth, surface.deviceHeight, {
                    filter: 'linear',
                }),
                programs: new Map(),
            };
        }

        syncPair(resources.pair, surface.deviceWidth, surface.deviceHeight);
        return resources;
    };

    const getProgram = (
        surface: GpuSurface,
        programs: Map<PostProcessEffectId, Program>,
        pass: PostProcessPass,
    ): Program => {
        let program = programs.get(pass.id);
        if (!program) {
            program = surface.createProgram(pass.fragmentShader);
            programs.set(pass.id, program);
        }
        return program;
    };

    return {
        render({ surface, program, uniforms, activeEffects }) {
            if (surface.deviceWidth <= 0 || surface.deviceHeight <= 0) {
                return;
            }

            const passes = getActivePostProcessPasses(activeEffects);
            const finalPass = passes[passes.length - 1];
            if (!finalPass) {
                surface.renderProgram(program, uniforms);
                return;
            }

            const { pair, programs } = ensureResources(surface);

            surface.renderTo(pair.write, program, uniforms);
            pair.swap();

            for (let i = 0; i < passes.length - 1; i++) {
                const pass = passes[i];
                if (!pass) {
                    continue;
                }
                const effectProgram = getProgram(surface, programs, pass);
                surface.renderTo(pair.write, effectProgram, {
                    u_source: pair.read.texture,
                    u_resolution: [surface.deviceWidth, surface.deviceHeight],
                });
                pair.swap();
            }

            const finalProgram = getProgram(surface, programs, finalPass);
            surface.renderProgram(finalProgram, {
                u_source: pair.read.texture,
                u_resolution: [surface.deviceWidth, surface.deviceHeight],
            });
        },
        destroy() {
            resources?.pair.destroy();
            resources?.programs.clear();
            resources = null;
        },
    };
}
