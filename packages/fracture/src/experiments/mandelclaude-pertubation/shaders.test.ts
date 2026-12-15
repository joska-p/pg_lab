/// <reference types="node" />
import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vite-plus/test';

import MANDELBROT_FRAGMENT_SHADER from '../mandelbroot-pertubation/fragment.glsl?raw';
import CDF_FRAGMENT_SHADER from './cdf.glsl?raw';
import DEBUG_FIELD_FRAGMENT_SHADER from './debugField.glsl?raw';
import DEBUG_STATS_FRAGMENT_SHADER from './debugStats.glsl?raw';
import MANDELCLAUDE_FRAGMENT_SHADER from './fragment.glsl?raw';
import RANGE_FRAGMENT_SHADER from './range.glsl?raw';

const DEBUG_VIEW_SHADERS = {
    debugField: DEBUG_FIELD_FRAGMENT_SHADER,
    debugStats: DEBUG_STATS_FRAGMENT_SHADER,
} as const;

// The statistics passes (#62): range reduces the field to its exterior
// min/max, cdf histograms those counts. They are not orbit shaders, so they
// compile through the same glslang gate without the orbit-fetch pins below.
const STATISTICS_SHADERS = {
    range: RANGE_FRAGMENT_SHADER,
    cdf: CDF_FRAGMENT_SHADER,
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

// The statistics passes sample a regular grid over the field resource. Both
// must skip interior pixels (negative smoothed count, the field sentinel),
// and the cdf pass must stay finite when the range is degenerate: it derives
// its bin count from the runtime-supplied target resolution (the resource
// width is the single source of that number) and guards the span before
// dividing the counts by it.
describe('mandelclaude statistics passes: sampling and degenerate range (#62)', () => {
    it('range excludes interior pixels and falls back on an empty or uniform field', () => {
        expect(RANGE_FRAGMENT_SHADER).toContain('if (s >= 0.0)');
        expect(RANGE_FRAGMENT_SHADER).toContain('if (!(mx > mn))');
        // A uniform sample keeps its real min instead of inventing [0, 1].
        expect(RANGE_FRAGMENT_SHADER).toContain('mx = mn + 1.0');
    });

    it('cdf excludes interior pixels and guards the degenerate span', () => {
        expect(CDF_FRAGMENT_SHADER).toContain('if (s >= 0.0)');
        expect(CDF_FRAGMENT_SHADER).toContain('!(span > 0.0)');
        // Infinite bounds pass the span test ([-Inf, finite] spans +Inf), so
        // they need their own rejection before any threshold is computed.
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

    for (const [name, source] of Object.entries({
        ...PRODUCTION_SHADERS,
        ...STATISTICS_SHADERS,
        ...DEBUG_VIEW_SHADERS,
    })) {
        it(`compiles the exact ${name} shader`, () => {
            const result = spawnSync(glslang, ['--stdin', '-S', 'frag'], {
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
});
