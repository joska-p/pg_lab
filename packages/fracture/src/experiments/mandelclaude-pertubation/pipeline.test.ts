import { describe, expect, it } from 'vite-plus/test';

import { FIELD_RESOURCE_ID, FRACTAL_PIPELINE } from './pipeline.ts';

describe('mandelclaude field pass: field resource (#61)', () => {
    it('declares the field as a canvas-matched RGBA32F resource', () => {
        const field = FRACTAL_PIPELINE.resources?.find(
            (resource) => resource.id === FIELD_RESOURCE_ID,
        );

        expect(field).toBeDefined();
        expect(field).toMatchObject({
            id: 'field',
            canvasMatched: true,
            format: 'rgba32f',
        });
        expect(field).not.toHaveProperty('width');
        expect(field).not.toHaveProperty('height');
    });

    it('targets the field resource from the mandelbrot pass', () => {
        const mandelbrotPass = FRACTAL_PIPELINE.passes.find((pass) => pass.id === 'mandelbrot');

        expect(mandelbrotPass?.target).toEqual({ resource: FIELD_RESOURCE_ID });
    });

    it('shows the raw field on screen through the temporary debug pass', () => {
        const debugPass = FRACTAL_PIPELINE.passes.find((pass) => pass.id === 'debug-field');

        expect(debugPass?.target).toBe('screen');
        expect(debugPass?.reads).toEqual([{ uniform: 'uField', resource: FIELD_RESOURCE_ID }]);
        expect(debugPass?.fragmentShader).toContain('texelFetch(uField');
        expect(
            FRACTAL_PIPELINE.passes.some((pass) => pass.id === 'colorize'),
            'colorize returns with its own inputs in #63',
        ).toBe(false);
    });
});
