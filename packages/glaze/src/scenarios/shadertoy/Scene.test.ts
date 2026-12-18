import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vite-plus/test';

import { buildShadertoyPipeline } from './pipeline.ts';

describe('Shadertoy effect chain', () => {
    it('routes the source through one canvas-matched resource and u_source', () => {
        const pipeline = buildShadertoyPipeline(true);

        expect(pipeline.resources).toEqual([{ id: 'main', canvasMatched: true, wrap: 'clamp' }]);
        expect(pipeline.passes.map(({ id }) => id)).toEqual(['shadertoy-main', 'invert-effect']);
        expect(pipeline.passes[0]?.target).toEqual({ resource: 'main' });
        expect(pipeline.passes[1]).toMatchObject({
            reads: [{ uniform: 'u_source', resource: 'main' }],
            target: 'screen',
        });
    });
});

describe('Shadertoy scenario GLSL compilation', () => {
    const glslang = 'glslangValidator';
    const available = spawnSync(glslang, ['--version'], { encoding: 'utf8' }).status === 0;

    if (!available) {
        if (process.env['CI']) {
            throw new Error('glslangValidator is required for Shadertoy scenario E3 checks in CI.');
        }

        return;
    }

    for (const pass of buildShadertoyPipeline(true).passes) {
        it(`compiles ${pass.id}`, () => {
            const result = spawnSync(glslang, ['--stdin', '-S', 'frag'], {
                input: pass.fragmentShader,
                encoding: 'utf8',
                timeout: 10000,
            });

            expect(result.stdout + result.stderr).toBe('');
            expect(result.status).toBe(0);
        });
    }
});
