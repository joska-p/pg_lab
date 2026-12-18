import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vite-plus/test';

import { POST_PROCESS_PIPELINE } from './pipeline.ts';

describe('post-process pipeline', () => {
    it('keeps both offscreen resources fixed at 512² with linear filtering', () => {
        expect(POST_PROCESS_PIPELINE.resources).toEqual([
            { id: 'source', width: 512, height: 512, wrap: 'clamp', filter: 'linear' },
            { id: 'vignette', width: 512, height: 512, wrap: 'clamp', filter: 'linear' },
        ]);
    });
});

describe('post-process GLSL compilation', () => {
    const glslang = 'glslangValidator';
    const available = spawnSync(glslang, ['--version'], { encoding: 'utf8' }).status === 0;

    if (!available) {
        if (process.env['CI']) {
            throw new Error('glslangValidator is required for post-process E3 checks in CI.');
        }

        return;
    }

    for (const pass of POST_PROCESS_PIPELINE.passes) {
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
