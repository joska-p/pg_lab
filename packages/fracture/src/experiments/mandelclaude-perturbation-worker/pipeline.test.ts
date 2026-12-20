import { describe, expect, it } from 'vite-plus/test';

import { FRACTAL_PIPELINE, REFERENCE_ORBIT_RESOURCE_ID } from './pipeline.ts';
import { ORBIT_TEXTURE_HEIGHT, ORBIT_TEXTURE_WIDTH } from './referenceOrbit.ts';

describe('mandelclaude perturbation worker pipeline', () => {
    it('declares the reference orbit as a fixed RG32F resource sized for the orbit capacity', () => {
        const orbit = FRACTAL_PIPELINE.resources?.find(
            (resource) => resource.id === REFERENCE_ORBIT_RESOURCE_ID,
        );

        expect(orbit).toMatchObject({
            id: REFERENCE_ORBIT_RESOURCE_ID,
            width: ORBIT_TEXTURE_WIDTH,
            height: ORBIT_TEXTURE_HEIGHT,
            wrap: 'clamp',
            format: 'rg32f',
        });
    });

    it('renders the perturbed fractal directly to the screen in a single pass', () => {
        expect(FRACTAL_PIPELINE.passes).toHaveLength(1);

        const pass = FRACTAL_PIPELINE.passes[0];

        expect(pass).toMatchObject({
            id: 'mandelbrot',
            reads: [{ uniform: 'uRefOrbit', resource: REFERENCE_ORBIT_RESOURCE_ID }],
            target: 'screen',
        });
        expect(pass?.fragmentShader).toContain('uMaxIterations');
    });
});
