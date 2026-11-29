import { describe, expect, it } from 'vite-plus/test';

import { deriveManualRenderKey, getManualUniforms, manual } from './manual';

describe('Manual consumer', () => {
    it('maps each control to the uniform expected by the shader', () => {
        expect(getManualUniforms(5, 0.7, 0.15)).toEqual({
            uDivisions: 5,
            uLightness: 0.7,
            uChroma: 0.15,
        });
    });

    it('keeps the render key stable while controls are unchanged', () => {
        expect(deriveManualRenderKey(5, 0.7, 0.15)).toBe(deriveManualRenderKey(5, 0.7, 0.15));
    });

    it('changes the render key when any control changes', () => {
        const original = deriveManualRenderKey(5, 0.7, 0.15);

        expect(deriveManualRenderKey(6, 0.7, 0.15)).not.toBe(original);
        expect(deriveManualRenderKey(5, 0.8, 0.15)).not.toBe(original);
        expect(deriveManualRenderKey(5, 0.7, 0.2)).not.toBe(original);
    });

    it('uses a time-independent shader, so skipping draws between control changes is safe', () => {
        expect(manual.fragmentShader).toContain('uniform float uDivisions;');
        expect(manual.fragmentShader).toContain('uniform float uLightness;');
        expect(manual.fragmentShader).toContain('uniform float uChroma;');
        expect(manual.fragmentShader).not.toMatch(/\biTime\b/);
    });
});
