import type { PipelineDescription } from '@repo/glaze/core/pipeline/types';

import CDF_FRAGMENT_SHADER from './cdf.glsl?raw';
import DEBUG_FIELD_FRAGMENT_SHADER from './debugField.glsl?raw';
import DEBUG_STATS_FRAGMENT_SHADER from './debugStats.glsl?raw';
import MANDELBROT_FRAGMENT_SHADER from './fragment.glsl?raw';
import HISTOGRAM_FRAGMENT_SHADER from './histogram.frag.glsl?raw';
import HISTOGRAM_VERTEX_SHADER from './histogram.vert.glsl?raw';
import HISTOGRAM_RESET_FRAGMENT_SHADER from './histogramReset.glsl?raw';
import RANGE_FRAGMENT_SHADER from './range.glsl?raw';
import RANGE_RESET_FRAGMENT_SHADER from './rangeReset.glsl?raw';
import RANGE_SCATTER_FRAGMENT_SHADER from './rangeScatter.frag.glsl?raw';
import RANGE_SCATTER_VERTEX_SHADER from './rangeScatter.vert.glsl?raw';
import { ORBIT_TEXTURE_WIDTH } from './referenceOrbit.ts';

// Width of the CDF histogram. The cdf shader derives its bin count from the
// target resolution the runtime supplies, so this resource width is the only
// place the number lives.
export const BINS = 256;

export const REF_ORBIT_RESOURCE_ID = 'refOrbit';
export const FIELD_RESOURCE_ID = 'field';
export const RANGE_ACCUMULATION_RESOURCE_ID = 'rangeAccumulation';
export const RANGE_RESOURCE_ID = 'range';
export const HISTOGRAM_RESOURCE_ID = 'histogram';
export const CDF_RESOURCE_ID = 'cdf';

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
            id: RANGE_ACCUMULATION_RESOURCE_ID,
            width: 1,
            height: 1,
            format: 'rgba32f',
            filter: 'nearest',
            wrap: 'clamp',
        },
        {
            id: RANGE_RESOURCE_ID,
            width: 1,
            height: 1,
            format: 'rgba32f',
            filter: 'nearest',
            wrap: 'clamp',
        },
        {
            id: HISTOGRAM_RESOURCE_ID,
            width: BINS,
            height: 1,
            format: 'rgba32f',
            filter: 'nearest',
            wrap: 'clamp',
        },
        {
            id: CDF_RESOURCE_ID,
            width: BINS,
            height: 1,
            format: 'rgba16f',
            filter: 'nearest',
            wrap: 'clamp',
        },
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
            id: 'range-reset',
            cadence: 'frame',
            fragmentShader: RANGE_RESET_FRAGMENT_SHADER,
            target: { resource: RANGE_ACCUMULATION_RESOURCE_ID },
        },
        {
            id: 'range-scatter',
            cadence: 'frame',
            fragmentShader: RANGE_SCATTER_FRAGMENT_SHADER,
            draw: {
                mode: 'points',
                source: FIELD_RESOURCE_ID,
                vertexShader: RANGE_SCATTER_VERTEX_SHADER,
            },
            blend: 'min',
            reads: [{ uniform: 'uField', resource: FIELD_RESOURCE_ID }],
            target: { resource: RANGE_ACCUMULATION_RESOURCE_ID },
        },
        {
            id: 'range',
            cadence: 'frame',
            fragmentShader: RANGE_FRAGMENT_SHADER,
            reads: [{ uniform: 'uRangeAccumulation', resource: RANGE_ACCUMULATION_RESOURCE_ID }],
            target: { resource: RANGE_RESOURCE_ID },
        },
        {
            id: 'histogram-reset',
            cadence: 'frame',
            fragmentShader: HISTOGRAM_RESET_FRAGMENT_SHADER,
            target: { resource: HISTOGRAM_RESOURCE_ID },
        },
        {
            id: 'histogram',
            cadence: 'frame',
            fragmentShader: HISTOGRAM_FRAGMENT_SHADER,
            draw: {
                mode: 'points',
                source: FIELD_RESOURCE_ID,
                vertexShader: HISTOGRAM_VERTEX_SHADER,
            },
            blend: 'additive',
            reads: [
                { uniform: 'uField', resource: FIELD_RESOURCE_ID },
                { uniform: 'uRange', resource: RANGE_RESOURCE_ID },
            ],
            target: { resource: HISTOGRAM_RESOURCE_ID },
        },
        {
            id: 'cdf',
            cadence: 'frame',
            fragmentShader: CDF_FRAGMENT_SHADER,
            reads: [
                { uniform: 'uHistogram', resource: HISTOGRAM_RESOURCE_ID },
                { uniform: 'uRange', resource: RANGE_RESOURCE_ID },
            ],
            target: { resource: CDF_RESOURCE_ID },
        },
        // Temporary debug views (#61, #62): the field view draws the raw
        // channels, then the statistics overlay blends the range and CDF
        // curves over its bottom band. The colorize pass replaces both (#63).
        {
            id: 'debug-field',
            cadence: 'frame',
            fragmentShader: DEBUG_FIELD_FRAGMENT_SHADER,
            reads: [{ uniform: 'uField', resource: FIELD_RESOURCE_ID }],
            target: 'screen',
        },
        {
            id: 'debug-stats',
            cadence: 'frame',
            fragmentShader: DEBUG_STATS_FRAGMENT_SHADER,
            blend: 'alpha',
            reads: [
                { uniform: 'uRange', resource: RANGE_RESOURCE_ID },
                { uniform: 'uCdf', resource: CDF_RESOURCE_ID },
            ],
            target: 'screen',
        },
    ],
};
