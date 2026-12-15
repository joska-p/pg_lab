/// <reference types="node" />

import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vite-plus/test';

import fragmentShader from './fragment.glsl?raw';

const glslang = 'glslangValidator';

const available = spawnSync(glslang, ['--version'], { encoding: 'utf8' }).status === 0;

if (!available && process.env['CI']) {
    throw new Error(
        'glslangValidator is unavailable in CI. Install glslang-tools in the workflow so E3 suites run.',
    );
}

describe.skipIf(!available)('Equalizer fragment shader', () => {
    it('compiles the exact production shader', () => {
        const result = spawnSync(glslang, ['--stdin', '-S', 'frag'], {
            input: fragmentShader,
            encoding: 'utf8',
            timeout: 10000,
        });

        if (result.status !== 0) {
            console.error(fragmentShader);
            console.error(result.stdout + result.stderr);
        }

        expect(result.status).toBe(0);
    });
});
