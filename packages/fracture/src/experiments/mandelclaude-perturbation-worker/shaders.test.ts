/// <reference types="node" />
import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vite-plus/test';

import FRACTAL_FRAGMENT_SHADER from './fragment.glsl?raw';

describe('mandelclaude perturbation worker shader: contracts', () => {
    it('reads the reference orbit and derives its row width from the uploaded texture', () => {
        expect(FRACTAL_FRAGMENT_SHADER).toContain('uniform sampler2D uRefOrbit;');
        expect(FRACTAL_FRAGMENT_SHADER).toContain('textureSize(uRefOrbit, 0)');
        expect(FRACTAL_FRAGMENT_SHADER).toContain('uRefLength');
        expect(FRACTAL_FRAGMENT_SHADER).not.toContain('TEX_W');
    });

    it('projects against the pass target resolution, not the canvas resolution', () => {
        expect(FRACTAL_FRAGMENT_SHADER).toContain('uniform vec2 uTargetResolution;');
        expect(FRACTAL_FRAGMENT_SHADER).not.toMatch(/\buResolution\b/u);
    });

    it('keeps the naive look controls and direct screen output', () => {
        expect(FRACTAL_FRAGMENT_SHADER).toContain('uniform int uAA;');
        expect(FRACTAL_FRAGMENT_SHADER).toContain('uniform float uBailout;');
        expect(FRACTAL_FRAGMENT_SHADER).toContain('uniform float uColorDensity;');
        expect(FRACTAL_FRAGMENT_SHADER).toContain('uniform vec3 uPhase;');
        expect(FRACTAL_FRAGMENT_SHADER).toContain('uniform float uEdgeWidth;');
        expect(FRACTAL_FRAGMENT_SHADER).toContain('uniform float uEdgeGamma;');
        expect(FRACTAL_FRAGMENT_SHADER).toContain('0.5 + 0.5 * cos(t + uPhase)');
    });
});

describe('mandelclaude perturbation worker shader: GLSL compilation (E3)', () => {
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

    it('compiles the exact fragment shader', () => {
        const result = spawnSync(glslang, ['--stdin', '-S', 'frag'], {
            input: FRACTAL_FRAGMENT_SHADER,
            encoding: 'utf8',
            timeout: 10000,
        });

        if (result.status !== 0) {
            console.error(FRACTAL_FRAGMENT_SHADER);
            console.error(result.stdout + result.stderr);
        }

        expect(result.status).toBe(0);
    });
});
