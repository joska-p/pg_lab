/// <reference types="node" />
import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vite-plus/test';

import FIELD_FRAGMENT_SHADER from './field.glsl?raw';
import RELIEF_FRAGMENT_SHADER from './relief.glsl?raw';

describe('mandelclaude relief shaders: contracts', () => {
    it('field pass derives the orbit width and target size from runtime values', () => {
        expect(FIELD_FRAGMENT_SHADER).toContain('textureSize(uRefOrbit, 0)');
        expect(FIELD_FRAGMENT_SHADER).toContain('uniform vec2 uTargetResolution;');
        expect(FIELD_FRAGMENT_SHADER).not.toMatch(/\buResolution\b/u);
        expect(FIELD_FRAGMENT_SHADER).toContain('vec4(distanceHeight, iterationHeight, 0.0, 1.0)');
        expect(FIELD_FRAGMENT_SHADER).toContain('vec4(1.0, 0.0, 1.0, 1.0)');
    });

    it('relief pass switches height mode, lights relief, and keeps a sober palette', () => {
        expect(RELIEF_FRAGMENT_SHADER).toContain('uniform sampler2D uField;');
        expect(RELIEF_FRAGMENT_SHADER).toContain('uniform int uHeightMode;');
        expect(RELIEF_FRAGMENT_SHADER).toContain('texelFetch(uField');
        expect(RELIEF_FRAGMENT_SHADER).toContain('HEIGHT_MODE_DISTANCE');
        expect(RELIEF_FRAGMENT_SHADER).toContain('ambientOcclusion');
        expect(RELIEF_FRAGMENT_SHADER).toContain('castShadow');
        expect(RELIEF_FRAGMENT_SHADER).toContain('dot(normal, lightDirection)');
        expect(RELIEF_FRAGMENT_SHADER).toContain('clamp(color, 0.0, 1.0)');
        expect(RELIEF_FRAGMENT_SHADER).not.toContain('reliefPalette');
        expect(RELIEF_FRAGMENT_SHADER).not.toMatch(/\bcos\(/u);
    });
});

describe('mandelclaude relief shaders: GLSL compilation (E3)', () => {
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

    const shaders = {
        field: FIELD_FRAGMENT_SHADER,
        relief: RELIEF_FRAGMENT_SHADER,
    } as const;

    for (const [name, source] of Object.entries(shaders)) {
        it(`compiles the exact ${name} frag shader`, () => {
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
