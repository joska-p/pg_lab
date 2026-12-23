/// <reference types="node" />

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vite-plus/test';

describe('Automa brush GLSL compilation', () => {
    const glslang = 'glslangValidator';
    const available = spawnSync(glslang, ['--version'], { encoding: 'utf8' }).status === 0;

    if (!available) {
        if (process.env['CI']) {
            throw new Error('glslangValidator is required for Automa E3 checks in CI.');
        }

        return;
    }

    it('compiles the exact production brush shader', () => {
        const source = readFileSync(join(import.meta.dirname, 'brush.glsl'), 'utf8');
        const result = spawnSync(glslang, ['--stdin', '-S', 'frag'], {
            input: source,
            encoding: 'utf8',
            timeout: 10000,
        });

        expect(result.stdout + result.stderr).toBe('');
        expect(result.status).toBe(0);
    });
});
