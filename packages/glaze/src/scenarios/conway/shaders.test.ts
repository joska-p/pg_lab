import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vite-plus/test';

import BRUSH_FRAGMENT_SHADER from './brush.glsl?raw';
import DISPLAY_FRAGMENT_SHADER from './display.glsl?raw';
import GRID_FRAGMENT_SHADER from './grid.glsl?raw';
import SEED_FRAGMENT_SHADER from './seed.glsl?raw';
import STEP_FRAGMENT_SHADER from './step.glsl?raw';

const PRODUCTION_SHADERS = {
    seed: SEED_FRAGMENT_SHADER,
    brush: BRUSH_FRAGMENT_SHADER,
    step: STEP_FRAGMENT_SHADER,
    display: DISPLAY_FRAGMENT_SHADER,
    grid: GRID_FRAGMENT_SHADER,
};

describe('Conway production GLSL compilation', () => {
    const glslang = 'glslangValidator';

    const checkAvailable = () => {
        try {
            return spawnSync(glslang, ['--version'], { encoding: 'utf8' }).status === 0;
        } catch {
            return false;
        }
    };

    if (!checkAvailable()) {
        if (process.env['CI']) {
            throw new Error(
                'glslangValidator is unavailable in CI. Install glslang-tools in the workflow so E3 suites run.',
            );
        }

        return;
    }

    for (const [name, source] of Object.entries(PRODUCTION_SHADERS)) {
        it(`compiles the exact ${name} shader`, () => {
            const result = spawnSync(glslang, ['--stdin', '-S', 'frag'], {
                input: source,
                encoding: 'utf8',
                timeout: 10000,
            });

            if (result.status !== 0) {
                console.error(source);
                console.error(result.stdout + result.stderr);
            }

            expect(result.status).toBe(0);
        });
    }
});
