/// <reference types="node" />
import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vite-plus/test';

import MANDELBROT_FRAGMENT_SHADER from '../mandelbroot-pertubation/fragment.glsl?raw';
import MANDELCLAUDE_FRAGMENT_SHADER from './fragment.glsl?raw';

// Both perturbation Experiments share the orbit fetch path: the uploaded
// ReferenceOrbit width is the only source of truth, so neither shader may
// duplicate it as a literal (the mandelclaude shader paired a 2048-wide
// literal with an 11-wide upload, reading zeros past the first row).
const PRODUCTION_SHADERS = {
    mandelclaude: MANDELCLAUDE_FRAGMENT_SHADER,
    mandelbroot: MANDELBROT_FRAGMENT_SHADER,
} as const;

describe('perturbation fragment shaders: orbit fetch width', () => {
    for (const [name, source] of Object.entries(PRODUCTION_SHADERS)) {
        it(`${name} derives the orbit row width from textureSize(uRefOrbit, 0)`, () => {
            expect(source).toContain('textureSize(uRefOrbit, 0)');
            expect(source).not.toContain('TEX_W');
        });
    }
});

describe('perturbation fragment shaders: GLSL compilation (E3)', () => {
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
