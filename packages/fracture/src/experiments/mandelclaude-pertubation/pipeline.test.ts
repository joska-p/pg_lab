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
            'debug-field',
            'debug-stats',
        ]);
    });

    it('overlays the range and cdf debug views on screen through an alpha-blended pass', () => {
        const debugStatsPass = FRACTAL_PIPELINE.passes.find((pass) => pass.id === 'debug-stats');

        expect(debugStatsPass?.target).toBe('screen');
        expect(debugStatsPass?.blend).toBe('alpha');
        expect(debugStatsPass?.reads).toEqual([
            { uniform: 'uRange', resource: RANGE_RESOURCE_ID },
            { uniform: 'uCdf', resource: CDF_RESOURCE_ID },
        ]);
        // The overlay must come after the field debug view it blends over.
        const passIds = FRACTAL_PIPELINE.passes.map((pass) => pass.id);
        expect(passIds.indexOf('debug-stats')).toBeGreaterThan(passIds.indexOf('debug-field'));
    });
});
