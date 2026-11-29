import { describe, expect, it } from 'vite-plus/test';

import { getManualUniforms, manual } from './manual';

describe('Manual consumer', () => {
    it('maps each control to the uniform expected by the shader', () => {
        expect(getManualUniforms(5, 0.7, 0.15)).toEqual({
            uDivisions: 5,
            uLightness: 0.7,
            uChroma: 0.15,
        });
    });

    it('uses a time-independent shader, so skipping draws between control changes is safe', () => {
        expect(manual.fragmentShader).toContain('uniform float uDivisions;');
        expect(manual.fragmentShader).toContain('uniform float uLightness;');
        expect(manual.fragmentShader).toContain('uniform float uChroma;');
        expect(manual.fragmentShader).not.toMatch(/\biTime\b/);
    });
});
