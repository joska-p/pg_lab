import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vite-plus/test';

import { POST_PROCESS_EFFECTS } from './effects';

describe('post-processing shader uniforms', () => {
    // glaze provides `uResolution` as a vec2 in the frame environment. A mismatched declaration
    // makes the uniform upload fail with INVALID_OPERATION and leaves it at (0, 0), which turns the
    // effect into a flat or black image.
    for (const effect of POST_PROCESS_EFFECTS) {
        it(`declares uResolution as a vec2 in the ${effect.id} pass`, () => {
            if (!/\buResolution\b/u.test(effect.fragmentShader)) {
                return;
            }
            const declaration = effect.fragmentShader.match(/uniform\s+\w+\s+uResolution\s*;/u);
            expect(declaration?.[0]).toMatch(/\bvec2\b/u);
        });
    }
});

describe('post-processing shaders', () => {
    const glslang = 'glslangValidator';
    const checkAvailable = () => {
        try {
            return spawnSync(glslang, ['--version'], { encoding: 'utf8' }).status === 0;
        } catch {
            return false;
        }
    };

    if (!checkAvailable()) {
        if (process.env.CI) {
            // E3 suites must never silently skip in CI.
            throw new Error(
                'glslangValidator is unavailable in CI. Install glslang-tools in the workflow so E3 suites run.',
            );
        }
        return;
    }

    for (const effect of POST_PROCESS_EFFECTS) {
        it(`compiles the ${effect.id} pass`, () => {
            const result = spawnSync(glslang, ['--stdin', '-S', 'frag'], {
                input: effect.fragmentShader,
                encoding: 'utf8',
                timeout: 10000,
            });

            if (result.status !== 0) {
                console.error(`GLSL validation failed for effect ${effect.id}`);
                console.error(effect.fragmentShader);
                console.error(result.stdout + result.stderr);
            }

            expect(result.status).toBe(0);
        });
    }
});
