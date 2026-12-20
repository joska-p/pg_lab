import { describe, expect, it } from 'vite-plus/test';

import { FIELD_RESOURCE_ID, FRACTAL_PIPELINE, REFERENCE_ORBIT_RESOURCE_ID } from './pipeline.ts';

describe('mandelclaude relief pipeline', () => {
    it('declares the height field as a canvas-matched RGBA32F resource', () => {
        const field = FRACTAL_PIPELINE.resources?.find(
            (resource) => resource.id === FIELD_RESOURCE_ID,
        );

        expect(field).toMatchObject({
            id: 'field',
            canvasMatched: true,
            format: 'rgba32f',
            filter: 'nearest',
        });
        expect(field).not.toHaveProperty('width');
        expect(field).not.toHaveProperty('height');
    });

    it('writes the fractal field offscreen then shades it to the screen', () => {
        expect(FRACTAL_PIPELINE.passes.map((pass) => pass.id)).toEqual(['field', 'relief']);

        const fieldPass = FRACTAL_PIPELINE.passes.find((pass) => pass.id === 'field');
        const reliefPass = FRACTAL_PIPELINE.passes.find((pass) => pass.id === 'relief');

        expect(fieldPass).toMatchObject({
            reads: [{ uniform: 'uRefOrbit', resource: REFERENCE_ORBIT_RESOURCE_ID }],
            target: { resource: FIELD_RESOURCE_ID },
        });
        expect(reliefPass).toMatchObject({
            reads: [{ uniform: 'uField', resource: FIELD_RESOURCE_ID }],
            target: 'screen',
        });
        expect(fieldPass?.fragmentShader).toContain('uMaxIterations');
        expect(reliefPass?.fragmentShader).toContain('uHeightMode');
    });
});
