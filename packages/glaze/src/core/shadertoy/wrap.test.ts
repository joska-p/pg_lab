import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vite-plus/test';

import { wrapShadertoyFragment } from './wrap.ts';

describe('wrapShadertoyFragment', () => {
    it('emits the minimal Image-source contract with initialized Shadertoy aliases', () => {
        const source = `void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    fragColor = vec4(fragCoord / iResolution.xy, iTime + iTimeDelta + float(iFrame), 0.5);
}`;

        expect(wrapShadertoyFragment(source)).toBe(`#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uFrameDelta;
uniform int uFrame;

vec3 iResolution;
float iTime;
float iTimeDelta;
int iFrame;

out vec4 glazeFragColor;

${source}

void main() {
    iResolution = vec3(uResolution, 1.0);
    iTime = uTime;
    iTimeDelta = uFrameDelta;
    iFrame = uFrame;
    vec4 fragColor = vec4(0.0);
    mainImage(fragColor, gl_FragCoord.xy);
    glazeFragColor = vec4(fragColor.rgb, 1.0);
}
`);
    });
});

describe('wrapShadertoyFragment GLSL compilation', () => {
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

    function compile(source: string) {
        return spawnSync(glslang, ['--stdin', '-S', 'frag'], {
            input: source,
            encoding: 'utf8',
            timeout: 10000,
        });
    }

    it('compiles the exact production output with all four aliases', () => {
        const wrapped = wrapShadertoyFragment(`
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    fragColor = vec4(uv, iTime + iTimeDelta + float(iFrame), 1.0);
}`);
        const result = compile(wrapped);

        if (result.status !== 0) {
            console.error(wrapped);
            console.error(result.stdout + result.stderr);
        }

        expect(result.status).toBe(0);
    });

    it('rejects an undeclared unsupported Shadertoy name', () => {
        const result = compile(
            wrapShadertoyFragment(`
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    fragColor = vec4(vec3(iFrameRate), 1.0);
}`),
        );

        expect(result.status).not.toBe(0);
        expect(result.stdout + result.stderr).toContain('iFrameRate');
    });

    it('compiles unsupported names declared as ordinary source uniforms', () => {
        const wrapped = wrapShadertoyFragment(`
uniform float iFrameRate;
uniform vec4 iDate;
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    fragColor = vec4(vec3(iFrameRate) + iDate.rgb, 1.0);
}`);
        const result = compile(wrapped);

        if (result.status !== 0) {
            console.error(wrapped);
            console.error(result.stdout + result.stderr);
        }

        expect(result.status).toBe(0);
    });
});
