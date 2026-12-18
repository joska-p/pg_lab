import { describe, expect, it } from 'vite-plus/test';

import {
    BINS,
    CDF_RESOURCE_ID,
    FIELD_RESOURCE_ID,
    FRACTAL_PIPELINE,
    HISTOGRAM_RESOURCE_ID,
    RANGE_ACCUMULATION_RESOURCE_ID,
    RANGE_RESOURCE_ID,
} from './pipeline.ts';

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
});

describe('mandelclaude statistics passes: range and cdf resources (#62)', () => {
    it('declares the range as a 1x1 float resource', () => {
        const range = FRACTAL_PIPELINE.resources?.find(
            (resource) => resource.id === RANGE_RESOURCE_ID,
        );

        expect(range).toBeDefined();
        expect(range).toMatchObject({ width: 1, height: 1, format: 'rgba32f' });
    });

    it('declares the cdf as BINS x 1 RGBA16F', () => {
        const cdf = FRACTAL_PIPELINE.resources?.find((resource) => resource.id === CDF_RESOURCE_ID);

        expect(BINS).toBe(256);
        expect(cdf).toBeDefined();
        expect(cdf).toMatchObject({ width: BINS, height: 1, format: 'rgba16f' });
    });

    it('scatters every field texel into exact range and histogram accumulators', () => {
        const rangeScatter = FRACTAL_PIPELINE.passes.find((pass) => pass.id === 'range-scatter');
        const histogram = FRACTAL_PIPELINE.passes.find((pass) => pass.id === 'histogram');

        expect(rangeScatter).toMatchObject({
            draw: { mode: 'points', source: FIELD_RESOURCE_ID },
            blend: 'min',
            reads: [{ uniform: 'uField', resource: FIELD_RESOURCE_ID }],
            target: { resource: RANGE_ACCUMULATION_RESOURCE_ID },
        });
        expect(histogram).toMatchObject({
            draw: { mode: 'points', source: FIELD_RESOURCE_ID },
            blend: 'additive',
            reads: [
                { uniform: 'uField', resource: FIELD_RESOURCE_ID },
                { uniform: 'uRange', resource: RANGE_RESOURCE_ID },
            ],
            target: { resource: HISTOGRAM_RESOURCE_ID },
        });
        expect(rangeScatter?.draw?.vertexShader).toContain('gl_VertexID');
        expect(histogram?.draw?.vertexShader).toContain('gl_VertexID');
    });

    it('finalizes the range and prefixes the exact histogram into the cdf', () => {
        const rangePass = FRACTAL_PIPELINE.passes.find((pass) => pass.id === 'range');
        const cdfPass = FRACTAL_PIPELINE.passes.find((pass) => pass.id === 'cdf');

        expect(rangePass?.target).toEqual({ resource: RANGE_RESOURCE_ID });
        expect(rangePass?.reads).toEqual([
            { uniform: 'uRangeAccumulation', resource: RANGE_ACCUMULATION_RESOURCE_ID },
        ]);
        expect(cdfPass?.target).toEqual({ resource: CDF_RESOURCE_ID });
        expect(cdfPass?.reads).toEqual([
            { uniform: 'uHistogram', resource: HISTOGRAM_RESOURCE_ID },
            { uniform: 'uRange', resource: RANGE_RESOURCE_ID },
        ]);

        const passIds = FRACTAL_PIPELINE.passes.map((pass) => pass.id);

        expect(passIds).toEqual([
            'mandelbrot',
            'range-reset',
            'range-scatter',
            'range',
            'histogram-reset',
            'histogram',
            'cdf',
            'colorize',
        ]);
    });
});

describe('mandelclaude colorize pass: final image (#63)', () => {
    it('draws the field through histogram coloring as the last pass, replacing the debug views', () => {
        const colorizePass = FRACTAL_PIPELINE.passes.find((pass) => pass.id === 'colorize');

        expect(colorizePass?.target).toBe('screen');
        expect(colorizePass?.reads).toEqual([
            { uniform: 'uField', resource: FIELD_RESOURCE_ID },
            { uniform: 'uRange', resource: RANGE_RESOURCE_ID },
            { uniform: 'uCdf', resource: CDF_RESOURCE_ID },
        ]);
        expect(colorizePass?.fragmentShader).toContain('texelFetch(uField');
        expect(colorizePass?.fragmentShader).toContain('texelFetch(uRange');
        expect(colorizePass?.fragmentShader).toContain('texelFetch(uCdf');

        // The final image needs the statistics of the current frame, and the
        // temporary debug views (#61, #62) are gone from the pipeline.
        const passIds = FRACTAL_PIPELINE.passes.map((pass) => pass.id);

        expect(passIds.indexOf('colorize')).toBeGreaterThan(passIds.indexOf('cdf'));
        expect(passIds.filter((id) => id.startsWith('debug'))).toEqual([]);
    });
});
