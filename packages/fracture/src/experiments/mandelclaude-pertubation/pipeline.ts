import type { PipelineDescription } from '@repo/glaze/core/pipeline/types';

import CDF_FRAGMENT_SHADER from './cdf.glsl?raw';
import DEBUG_FIELD_FRAGMENT_SHADER from './debugField.glsl?raw';
import MANDELBROT_FRAGMENT_SHADER from './fragment.glsl?raw';
import RANGE_FRAGMENT_SHADER from './range.glsl?raw';
import { ORBIT_TEXTURE_WIDTH } from './referenceOrbit.ts';

// Must match BINS in cdf.glsl.
const BINS = 256;

export const REF_ORBIT_RESOURCE_ID = 'refOrbit';
export const FIELD_RESOURCE_ID = 'field';

export const FRACTAL_PIPELINE: PipelineDescription = {
    resources: [
        {
            id: REF_ORBIT_RESOURCE_ID,
            width: ORBIT_TEXTURE_WIDTH,
            height: 1,
            wrap: 'clamp',
            format: 'rg32f',
        },
        {
            id: FIELD_RESOURCE_ID,
            canvasMatched: true,
            format: 'rgba32f',
            filter: 'nearest',
            wrap: 'clamp',
        },
        {
            id: 'range',
            width: ORBIT_TEXTURE_WIDTH,
            height: 1,
            format: 'rgba8',
            filter: 'nearest',
            wrap: 'clamp',
        },
        { id: 'cdf', width: BINS, height: 1, format: 'rgba8', filter: 'nearest', wrap: 'clamp' },
    ],
    passes: [
        {
            id: 'mandelbrot',
            cadence: 'frame',
            fragmentShader: MANDELBROT_FRAGMENT_SHADER,
            target: { resource: FIELD_RESOURCE_ID },
            reads: [{ uniform: 'uRefOrbit', resource: REF_ORBIT_RESOURCE_ID }],
        },
        {
            id: 'range',
            cadence: 'frame',
            fragmentShader: RANGE_FRAGMENT_SHADER,
            reads: [{ uniform: 'uField', resource: FIELD_RESOURCE_ID }],
            target: { resource: 'range' },
        },
        {
            id: 'cdf',
            cadence: 'frame',
            fragmentShader: CDF_FRAGMENT_SHADER,
            reads: [
                { uniform: 'uField', resource: FIELD_RESOURCE_ID },
                { uniform: 'uRange', resource: 'range' },
            ],
            target: { resource: 'cdf' },
        },
        // Temporary debug view (#61): the colorize pass returns once range and CDF
        // hold real float statistics (#62, #63).
        {
            id: 'debug-field',
            cadence: 'frame',
            fragmentShader: DEBUG_FIELD_FRAGMENT_SHADER,
            reads: [{ uniform: 'uField', resource: FIELD_RESOURCE_ID }],
            target: 'screen',
        },
    ],
};
