/// <reference types="node" />
import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vite-plus/test';

import MANDELBROT_FRAGMENT_SHADER from '../mandelbroot-pertubation/fragment.glsl?raw';
import CDF_FRAGMENT_SHADER from './cdf.glsl?raw';
import DEBUG_FIELD_FRAGMENT_SHADER from './debugField.glsl?raw';
import DEBUG_STATS_FRAGMENT_SHADER from './debugStats.glsl?raw';
import MANDELCLAUDE_FRAGMENT_SHADER from './fragment.glsl?raw';
import HISTOGRAM_FRAGMENT_SHADER from './histogram.frag.glsl?raw';
import HISTOGRAM_VERTEX_SHADER from './histogram.vert.glsl?raw';
import HISTOGRAM_RESET_FRAGMENT_SHADER from './histogramReset.glsl?raw';
import RANGE_FRAGMENT_SHADER from './range.glsl?raw';
import RANGE_RESET_FRAGMENT_SHADER from './rangeReset.glsl?raw';
import RANGE_SCATTER_FRAGMENT_SHADER from './rangeScatter.frag.glsl?raw';
import RANGE_SCATTER_VERTEX_SHADER from './rangeScatter.vert.glsl?raw';

const DEBUG_VIEW_SHADERS = {
    debugField: DEBUG_FIELD_FRAGMENT_SHADER,
    debugStats: DEBUG_STATS_FRAGMENT_SHADER,
} as const;

// The statistics passes (#62) reduce every exterior field texel into a range
// and an exact histogram, then prefix the histogram into the CDF.
const STATISTICS_FRAGMENT_SHADERS = {
    range: RANGE_FRAGMENT_SHADER,
    rangeReset: RANGE_RESET_FRAGMENT_SHADER,
    rangeScatter: RANGE_SCATTER_FRAGMENT_SHADER,
    histogram: HISTOGRAM_FRAGMENT_SHADER,
    histogramReset: HISTOGRAM_RESET_FRAGMENT_SHADER,
    cdf: CDF_FRAGMENT_SHADER,
} as const;

const STATISTICS_VERTEX_SHADERS = {
    rangeScatter: RANGE_SCATTER_VERTEX_SHADER,
    histogram: HISTOGRAM_VERTEX_SHADER,
} as const;

// Both perturbation Experiments share the orbit fetch path: the uploaded
// ReferenceOrbit width is the only source of truth, so neither shader may
// duplicate it as a literal (the mandelclaude shader paired a 2048-wide
// literal with an 11-wide upload, reading zeros past the first row).
const PRODUCTION_SHADERS = {
    mandelclaude: MANDELCLAUDE_FRAGMENT_SHADER,
    mandelbroot: MANDELBROT_FRAGMENT_SHADER,
} as const;

describe('perturbation fragment shaders: orbit fetch width', () => {
    for (const [name, source] of Object.entries(PRODUCTION_SHADERS)) {
        it(`${name} derives the orbit row width from textureSize(uRefOrbit, 0)`, () => {
            expect(source).toContain('textureSize(uRefOrbit, 0)');
            expect(source).not.toContain('TEX_W');
        });
    }
});

// The mandelclaude pass renders offscreen into the field resource: its
// projection must follow the target resolution supplied per pass by the
// runtime, never the canvas resolution, which differs whenever the target
// size differs from the drawing buffer.
describe('mandelclaude field pass: target resolution', () => {
    it('declares uTargetResolution and never reads the canvas uResolution', () => {
        expect(MANDELCLAUDE_FRAGMENT_SHADER).toContain('uniform vec2 uTargetResolution;');
        expect(MANDELCLAUDE_FRAGMENT_SHADER).not.toMatch(/\buResolution\b/u);
    });
});

// Both scatter passes visit every field texel through gl_VertexID and exclude
// the interior sentinel. The CDF only consumes the resulting exact histogram;
// it must remain finite for a degenerate range and derive its bin count from
// the target resource rather than a duplicated literal.
describe('mandelclaude statistics passes: full-field reduction and degenerate range (#62)', () => {
    it('range excludes interior pixels and preserves a uniform field real min/max', () => {
        expect(RANGE_SCATTER_VERTEX_SHADER).toContain('gl_VertexID');
        expect(RANGE_SCATTER_VERTEX_SHADER).toContain('texelFetch(uField, pixel, 0)');
        expect(RANGE_SCATTER_FRAGMENT_SHADER).toContain('if (!(count >= 0.0))');
        expect(RANGE_FRAGMENT_SHADER).toContain('vec4(reduction.x, -reduction.y, 0.0, 1.0)');
        expect(RANGE_FRAGMENT_SHADER).not.toContain('mn + 1.0');
    });

    it('histogram excludes interior pixels and cdf guards the degenerate span', () => {
        expect(HISTOGRAM_VERTEX_SHADER).toContain('gl_VertexID');
        expect(HISTOGRAM_VERTEX_SHADER).toContain('texelFetch(uField, pixel, 0)');
        expect(HISTOGRAM_VERTEX_SHADER).toContain('!(count >= 0.0)');
        expect(CDF_FRAGMENT_SHADER).toContain('uniform sampler2D uHistogram;');
        expect(CDF_FRAGMENT_SHADER).not.toContain('uniform sampler2D uField;');
        expect(CDF_FRAGMENT_SHADER).toContain('!(span > 0.0)');
        // Infinite bounds pass the span test ([-Inf, finite] spans +Inf), so
        // they need their own rejection before any normalization.
        expect(CDF_FRAGMENT_SHADER).toContain('isinf(range.x)');
        expect(CDF_FRAGMENT_SHADER).toContain('isnan(range.x)');
    });

    it('cdf derives its bin count from uTargetResolution, not a duplicated literal', () => {
        expect(CDF_FRAGMENT_SHADER).toContain('uniform vec2 uTargetResolution;');
        expect(CDF_FRAGMENT_SHADER).toContain('uTargetResolution.x');
        expect(CDF_FRAGMENT_SHADER).not.toMatch(/const float BINS/u);
    });
});

describe('perturbation fragment shaders: GLSL compilation (E3)', () => {
    const glslang = 'glslangValidator';
    const checkAvailable = () => {
        try {
            return spawnSync(glslang, ['--version'], { encoding: 'utf8' }).status === 0;
        } catch {
            return false;
        }
    };

    if (!checkAvailable()) {
        if (process.env['CI']) {
            throw new Error(
                'glslangValidator is unavailable in CI. Install glslang-tools in the workflow so E3 suites run.',
            );
        }
        return;
    }

    const fragmentShaders = {
        ...PRODUCTION_SHADERS,
        ...STATISTICS_FRAGMENT_SHADERS,
        ...DEBUG_VIEW_SHADERS,
    };
    for (const [stage, shaders] of [
        ['frag', fragmentShaders],
        ['vert', STATISTICS_VERTEX_SHADERS],
    ] as const) {
        for (const [name, source] of Object.entries(shaders)) {
            it(`compiles the exact ${name} ${stage} shader`, () => {
                const result = spawnSync(glslang, ['--stdin', '-S', stage], {
                    input: source,
                    encoding: 'utf8',
                    timeout: 10000,
                });

                if (result.status !== 0) {
                    console.error(source);
                    console.error(result.stdout + result.stderr);
                }
                expect(result.status).toBe(0);
            });
        }
    }
});
