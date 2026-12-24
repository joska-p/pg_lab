import { describe, expect, it } from 'vite-plus/test';

import {
    IMAGE_SIZE,
    THUMBNAIL_SIZE,
    checkNonDegenerate,
    computeSeedDiversity,
    inspectNonDegenerate,
    scoreGrammar,
    scoreImage,
} from './scoring.ts';

function createImage(fill: (x: number, y: number) => [number, number, number]): {
    rgb: Float32Array;
    rgbBytes: Uint8Array;
} {
    const pixelCount = IMAGE_SIZE * IMAGE_SIZE;
    const rgb = new Float32Array(pixelCount * 3);
    const rgbBytes = new Uint8Array(pixelCount * 3);

    for (let y = 0; y < IMAGE_SIZE; y++) {
        for (let x = 0; x < IMAGE_SIZE; x++) {
            const [r, g, b] = fill(x, y);
            const offset = (y * IMAGE_SIZE + x) * 3;

            rgb[offset] = r;
            rgb[offset + 1] = g;
            rgb[offset + 2] = b;
            rgbBytes[offset] = Math.round(Math.max(0, Math.min(1, r)) * 255);
            rgbBytes[offset + 1] = Math.round(Math.max(0, Math.min(1, g)) * 255);
            rgbBytes[offset + 2] = Math.round(Math.max(0, Math.min(1, b)) * 255);
        }
    }

    return { rgb, rgbBytes };
}

describe('inspectNonDegenerate / checkNonDegenerate', () => {
    it('returns all failing reasons without short-circuiting for finite images and short-circuits on non-finite', () => {
        // Flat middle-gray image fails both low-std and low-range, but is not clipped
        const flat = createImage(() => [0.5, 0.5, 0.5]);
        const flatCheck = inspectNonDegenerate(flat.rgb);

        expect(flatCheck.isNonDegenerate).toBe(false);
        expect(flatCheck.failureReasons).toEqual(['low-std', 'low-range']);
        expect(flatCheck.clippedRatio).toBe(0);
        expect(flatCheck.luminanceStd).toBeCloseTo(0, 5);
        expect(flatCheck.luminanceRange90).toBeCloseTo(0, 5);
        expect(checkNonDegenerate(flat.rgb)).toBe(false);

        // Flat black image fails all three finite checks at once
        const allBlack = createImage(() => [0, 0, 0]);
        const blackCheck = inspectNonDegenerate(allBlack.rgb);

        expect(blackCheck.isNonDegenerate).toBe(false);
        expect(blackCheck.failureReasons).toEqual(['clipped', 'low-std', 'low-range']);

        // Non-finite pixel short-circuits with only non-finite
        const withNaN = createImage((x) => [x / IMAGE_SIZE, 0.5, 0.5]);

        withNaN.rgb[9] = Number.NaN;
        const nanCheck = inspectNonDegenerate(withNaN.rgb);

        expect(nanCheck.isNonDegenerate).toBe(false);
        expect(nanCheck.failureReasons).toEqual(['non-finite']);
        expect(nanCheck.luminanceStd).toBeUndefined();
        expect(checkNonDegenerate(withNaN.rgb)).toBe(false);

        // 90% black (all channels <= 0.01), 10% white (all channels >= 0.99): high contrast but 100% clipped
        const clipped = createImage((x, y) => {
            const idx = y * IMAGE_SIZE + x;

            return idx < IMAGE_SIZE * IMAGE_SIZE * 0.9 ? [0, 0, 0] : [1, 1, 1];
        });
        const clippedCheck = inspectNonDegenerate(clipped.rgb);

        expect(clippedCheck.isNonDegenerate).toBe(false);
        expect(clippedCheck.failureReasons).toEqual(['clipped']);
        expect(checkNonDegenerate(clipped.rgb)).toBe(false);
    });

    it('accepts a smooth colorful gradient with sufficient contrast', () => {
        const gradient = createImage((x, y) => [
            x / (IMAGE_SIZE - 1),
            y / (IMAGE_SIZE - 1),
            ((x + y) % IMAGE_SIZE) / (IMAGE_SIZE - 1),
        ]);

        expect(checkNonDegenerate(gradient.rgb)).toBe(true);
    });
});

describe('scoreImage', () => {
    it('returns zero score for degenerate images and bounded positive sub-scores for structured images', () => {
        const flat = createImage(() => [0.2, 0.2, 0.2]);
        const flatScore = scoreImage(flat.rgb, flat.rgbBytes);

        expect(flatScore.isNonDegenerate).toBe(false);
        expect(flatScore.sInt).toBe(0);

        // Structured multi-frequency pattern with varied colors and moderate gradients
        const structured = createImage((x, y) => {
            const nx = (x / (IMAGE_SIZE - 1)) * Math.PI * 4;
            const ny = (y / (IMAGE_SIZE - 1)) * Math.PI * 4;

            return [
                0.5 + 0.45 * Math.sin(nx) * Math.cos(ny),
                0.5 + 0.45 * Math.sin(nx * 0.7 + 1.1),
                0.5 + 0.45 * Math.cos(ny * 1.3 + 0.4),
            ];
        });
        const structuredScore = scoreImage(structured.rgb, structured.rgbBytes);

        expect(structuredScore.isNonDegenerate).toBe(true);
        expect(structuredScore.sComp).toBeGreaterThan(0);
        expect(structuredScore.sComp).toBeLessThanOrEqual(1);
        expect(structuredScore.sColor).toBeGreaterThan(0.3);
        expect(structuredScore.sColor).toBeLessThanOrEqual(1);
        expect(structuredScore.sGrad).toBeGreaterThan(0.3);
        expect(structuredScore.sGrad).toBeLessThanOrEqual(1);
        expect(structuredScore.sInt).toBeGreaterThan(0.1);
        expect(structuredScore.sInt).toBeLessThanOrEqual(1);
    });
});

describe('computeSeedDiversity & scoreGrammar', () => {
    it('returns zero diversity with fewer than two non-degenerate thumbnails', () => {
        const thumb = new Float32Array(THUMBNAIL_SIZE * THUMBNAIL_SIZE * 3).fill(0.5);

        expect(computeSeedDiversity([])).toBe(0);
        expect(computeSeedDiversity([thumb])).toBe(0);
    });

    it('computes mean pairwise RMS distance and applies diversity multiplier to grammar score', () => {
        const len = THUMBNAIL_SIZE * THUMBNAIL_SIZE * 3;
        const thumbA = new Float32Array(len).fill(0);
        const thumbB = new Float32Array(len).fill(0.3);

        // RMS distance between all-0 and all-0.3 is exactly 0.3
        expect(computeSeedDiversity([thumbA, thumbB])).toBeCloseTo(0.3, 5);

        const summary = scoreGrammar([
            {
                score: {
                    isNonDegenerate: true,
                    failureReasons: [],
                    sComp: 0.9,
                    sColor: 0.8,
                    sGrad: 0.7,
                    gBar: 0.1,
                    sInt: 0.8,
                },
                thumbnail: thumbA,
            },
            {
                score: {
                    isNonDegenerate: true,
                    failureReasons: [],
                    sComp: 0.5,
                    sColor: 0.6,
                    sGrad: 0.3,
                    gBar: 0.1,
                    sInt: 0.6,
                },
                thumbnail: thumbB,
            },
            {
                score: {
                    isNonDegenerate: false,
                    failureReasons: ['low-std', 'low-range'],
                    sComp: 0,
                    sColor: 0,
                    sGrad: 0,
                    gBar: 0,
                    sInt: 0,
                },
                thumbnail: undefined,
            },
        ]);

        // Mean Q = (0.8 + 0.6 + 0) / 3, D_seed = 0.3 >= 0.15 so multiplier = 1
        // meanComp and meanGradScore are averaged over non-degenerate seeds only
        expect(summary.nonDegenerateRate).toBeCloseTo(2 / 3, 5);
        expect(summary.meanComp).toBeCloseTo(0.7, 5);
        expect(summary.meanGradScore).toBeCloseTo(0.5, 5);
        expect(summary.meanColorRichness).toBeCloseTo(0.7, 5);
        expect(summary.meanInterestingness).toBeCloseTo(1.4 / 3, 5);
        expect(summary.seedDiversity).toBeCloseTo(0.3, 5);
        expect(summary.score).toBeCloseTo(1.4 / 3, 5);
    });

    it('counts non-degenerate images even when their thumbnail is missing', () => {
        const score = {
            isNonDegenerate: true,
            failureReasons: [] as const,
            sComp: 0.8,
            sColor: 0.8,
            sGrad: 0.8,
            gBar: 0.1,
            sInt: 0.4,
        };
        const summary = scoreGrammar([
            { score, thumbnail: undefined },
            {
                score: {
                    isNonDegenerate: false,
                    failureReasons: ['low-std'],
                    sComp: 0,
                    sColor: 0,
                    sGrad: 0,
                    gBar: 0,
                    sInt: 0,
                },
                thumbnail: undefined,
            },
        ]);

        expect(summary.nonDegenerateRate).toBeCloseTo(0.5, 5);
        expect(summary.meanInterestingness).toBeCloseTo(0.2, 5);
        expect(summary.seedDiversity).toBe(0);
        expect(summary.score).toBe(0);
    });
});
