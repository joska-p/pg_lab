import { describe, expect, it } from 'vite-plus/test';

import { wrapShadertoyFragment } from './wrap.ts';

describe('wrapShadertoyFragment', () => {
    it('adapts mainImage to a WebGL2 fragment entry point with Shadertoy uniforms', () => {
        const source = `void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    fragColor = vec4(fragCoord, 0.25, 0.5);
}`;
        const wrapped = wrapShadertoyFragment(source);

        expect(wrapped.startsWith('#version 300 es\nprecision highp float;')).toBe(true);
        for (const declaration of [
            'uniform vec3 iResolution;',
            'uniform float iTime;',
            'uniform float iTimeDelta;',
            'uniform float iFrameRate;',
            'uniform int iFrame;',
            'uniform vec4 iDate;',
        ]) {
            expect(wrapped).toContain(declaration);
        }
        expect(wrapped).toContain(source);
        expect(wrapped).toContain('mainImage(fragColor, gl_FragCoord.xy);');
        expect(wrapped).toContain('glazeFragColor = vec4(fragColor.rgb, 1.0);');
        expect(wrapped).toContain('out vec4 glazeFragColor;');
    });
});
