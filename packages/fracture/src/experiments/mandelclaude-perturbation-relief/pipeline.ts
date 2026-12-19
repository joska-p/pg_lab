import type { PipelineDescription } from '@repo/glaze/core/pipeline/types';

import FIELD_FRAGMENT_SHADER from './field.glsl?raw';
import { ORBIT_TEXTURE_HEIGHT, ORBIT_TEXTURE_WIDTH } from './referenceOrbit.ts';
import RELIEF_FRAGMENT_SHADER from './relief.glsl?raw';

export const REFERENCE_ORBIT_RESOURCE_ID = 'refOrbit';
export const FIELD_RESOURCE_ID = 'field';

export const FRACTAL_PIPELINE: PipelineDescription = {
    resources: [
        {
            id: REFERENCE_ORBIT_RESOURCE_ID,
            width: ORBIT_TEXTURE_WIDTH,
            height: ORBIT_TEXTURE_HEIGHT,
            wrap: 'clamp',
            format: 'rg32f',
        },
        {
            id: FIELD_RESOURCE_ID,
            canvasMatched: true,
            wrap: 'clamp',
            filter: 'nearest',
            format: 'rgba32f',
        },
    ],
    passes: [
        {
            id: 'field',
            cadence: 'frame',
            fragmentShader: FIELD_FRAGMENT_SHADER,
            reads: [{ uniform: 'uRefOrbit', resource: REFERENCE_ORBIT_RESOURCE_ID }],
            target: { resource: FIELD_RESOURCE_ID },
        },
        {
            id: 'relief',
            cadence: 'frame',
            fragmentShader: RELIEF_FRAGMENT_SHADER,
            reads: [{ uniform: 'uField', resource: FIELD_RESOURCE_ID }],
            target: 'screen',
        },
    ],
};
