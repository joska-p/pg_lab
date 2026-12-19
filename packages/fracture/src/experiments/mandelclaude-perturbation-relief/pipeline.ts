import type { PipelineDescription } from '@repo/glaze/core/pipeline/types';

import FRACTAL_FRAGMENT_SHADER from './fragment.glsl?raw';
import { ORBIT_TEXTURE_HEIGHT, ORBIT_TEXTURE_WIDTH } from './referenceOrbit.ts';

export const REFERENCE_ORBIT_RESOURCE_ID = 'refOrbit';

export const FRACTAL_PIPELINE: PipelineDescription = {
    resources: [
        {
            id: REFERENCE_ORBIT_RESOURCE_ID,
            width: ORBIT_TEXTURE_WIDTH,
            height: ORBIT_TEXTURE_HEIGHT,
            wrap: 'clamp',
            format: 'rg32f',
        },
    ],
    passes: [
        {
            id: 'mandelbrot-relief',
            cadence: 'frame',
            fragmentShader: FRACTAL_FRAGMENT_SHADER,
            reads: [{ uniform: 'uRefOrbit', resource: REFERENCE_ORBIT_RESOURCE_ID }],
            target: 'screen',
        },
    ],
};
