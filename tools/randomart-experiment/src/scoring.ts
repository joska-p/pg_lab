import { deflateSync } from 'node:zlib';

export const IMAGE_SIZE = 64;
export const THUMBNAIL_SIZE = 8;
export const SCORING_VERSION = 'v1-exp1';

export const MIN_LUMINANCE_STD = 0.05;
export const MIN_LUMINANCE_IQR90 = 0.2;
export const MAX_CLIPPED_RATIO = 0.85;
export const CLIP_LOW = 0.01;
export const CLIP_HIGH = 0.99;

export const DEFLATE_CENTER = 0.35;
export const DEFLATE_SIGMA = 0.18;
export const GRADIENT_CENTER = 0.1;
export const GRADIENT_SIGMA = 0.08;
export const DIVERSITY_TARGET = 0.15;

export const HISTOGRAM_BINS_PER_CHANNEL = 4;

const MAX_HISTOGRAM_ENTROPY = Math.log2(HISTOGRAM_BINS_PER_CHANNEL ** 3);

export const SCORING_PARAMS = {
    imageSize: IMAGE_SIZE,
    thumbnailSize: THUMBNAIL_SIZE,
    minLuminanceStd: MIN_LUMINANCE_STD,
    minLuminanceIqr90: MIN_LUMINANCE_IQR90,
    maxClippedRatio: MAX_CLIPPED_RATIO,
    clipLow: CLIP_LOW,
    clipHigh: CLIP_HIGH,
    deflateCenter: DEFLATE_CENTER,
    deflateSigma: DEFLATE_SIGMA,
    gradientCenter: GRADIENT_CENTER,
    gradientSigma: GRADIENT_SIGMA,
    diversityTarget: DIVERSITY_TARGET,
    histogramBinsPerChannel: HISTOGRAM_BINS_PER_CHANNEL,
} as const;

export const DEGENERATE_REASONS = ['non-finite', 'clipped', 'low-std', 'low-range'] as const;
export type DegenerateReason = (typeof DEGENERATE_REASONS)[number];

export interface DegeneracyCheckResult {
    readonly isNonDegenerate: boolean;
    readonly failureReasons: readonly DegenerateReason[];
    readonly clippedRatio?: number;
    readonly luminanceStd?: number;
    readonly luminanceRange90?: number;
}

export interface ImageScore {
    readonly isNonDegenerate: boolean;
    readonly failureReasons: readonly DegenerateReason[];
    readonly clippedRatio?: number;
    readonly luminanceStd?: number;
    readonly luminanceRange90?: number;
    readonly deflateRatio?: number;
    readonly sComp: number;
    readonly sColor: number;
    readonly sGrad: number;
    readonly gBar: number;
    readonly sInt: number;
}

export interface EvaluatedImage {
    readonly score: ImageScore;
    readonly thumbnail: Float32Array | undefined;
}

export interface GrammarScoreSummary {
    readonly nonDegenerateRate: number;
    readonly meanComp: number;
    readonly meanColorRichness: number;
    readonly meanGradScore: number;
    readonly meanGradient: number;
    readonly meanInterestingness: number;
    readonly seedDiversity: number;
    readonly score: number;
}

function relativeLuminance(r: number, g: number, b: number): number {
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function bellCurve(value: number, center: number, sigma: number): number {
    const z = (value - center) / sigma;

    return Math.exp(-0.5 * z * z);
}

/**
 * Three-check non-degenerate hard gate on a 64x64 sRGB float buffer in [0, 1]. Non-finite buffers
 * short-circuit because luminance statistics are undefined. Finite buffers evaluate all three
 * checks and return every failing reason.
 */
export function inspectNonDegenerate(rgb: Float32Array): DegeneracyCheckResult {
    const pixelCount = IMAGE_SIZE * IMAGE_SIZE;

    if (rgb.length !== pixelCount * 3) {
        return { isNonDegenerate: false, failureReasons: ['non-finite'] };
    }

    const luminances = new Float32Array(pixelCount);
    let lumSum = 0;
    let clippedCount = 0;

    for (let i = 0; i < pixelCount; i++) {
        const offset = i * 3;
        const r = rgb[offset];
        const g = rgb[offset + 1];
        const b = rgb[offset + 2];

        if (r === undefined || g === undefined || b === undefined) {
            return { isNonDegenerate: false, failureReasons: ['non-finite'] };
        }

        if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
            return { isNonDegenerate: false, failureReasons: ['non-finite'] };
        }

        const lum = relativeLuminance(r, g, b);

        luminances[i] = lum;
        lumSum += lum;

        const rPinned = r <= CLIP_LOW || r >= CLIP_HIGH;
        const gPinned = g <= CLIP_LOW || g >= CLIP_HIGH;
        const bPinned = b <= CLIP_LOW || b >= CLIP_HIGH;

        if (rPinned && gPinned && bPinned) {
            clippedCount++;
        }
    }

    const clippedRatio = clippedCount / pixelCount;
    const meanLum = lumSum / pixelCount;
    let varianceSum = 0;

    for (const lum of luminances) {
        const diff = lum - meanLum;

        varianceSum += diff * diff;
    }

    const luminanceStd = Math.sqrt(varianceSum / pixelCount);

    luminances.sort();

    const p5 = luminances[Math.floor(0.05 * (pixelCount - 1))];
    const p95 = luminances[Math.floor(0.95 * (pixelCount - 1))];

    if (p5 === undefined || p95 === undefined) {
        return { isNonDegenerate: false, failureReasons: ['non-finite'] };
    }

    const luminanceRange90 = p95 - p5;
    const failureReasons: DegenerateReason[] = [];

    if (clippedRatio >= MAX_CLIPPED_RATIO) {
        failureReasons.push('clipped');
    }

    if (luminanceStd < MIN_LUMINANCE_STD) {
        failureReasons.push('low-std');
    }

    if (luminanceRange90 < MIN_LUMINANCE_IQR90) {
        failureReasons.push('low-range');
    }

    return {
        isNonDegenerate: failureReasons.length === 0,
        failureReasons,
        clippedRatio,
        luminanceStd,
        luminanceRange90,
    };
}

/** Boolean wrapper around `inspectNonDegenerate`. */
export function checkNonDegenerate(rgb: Float32Array): boolean {
    return inspectNonDegenerate(rgb).isNonDegenerate;
}

function readChannel(rgb: Float32Array, offset: number): number {
    const value = rgb[offset];

    if (value === undefined) {
        throw new Error(`RGB buffer is missing channel at offset ${offset}`);
    }

    return value;
}

function computeColorRichness(rgb: Float32Array): number {
    const pixelCount = IMAGE_SIZE * IMAGE_SIZE;
    const bins = new Int32Array(HISTOGRAM_BINS_PER_CHANNEL ** 3);

    for (let i = 0; i < pixelCount; i++) {
        const offset = i * 3;
        const rBin = Math.min(3, Math.max(0, Math.floor(readChannel(rgb, offset) * 4)));
        const gBin = Math.min(3, Math.max(0, Math.floor(readChannel(rgb, offset + 1) * 4)));
        const bBin = Math.min(3, Math.max(0, Math.floor(readChannel(rgb, offset + 2) * 4)));
        const binIndex = rBin * 16 + gBin * 4 + bBin;
        const currentBinCount = bins[binIndex];

        if (currentBinCount === undefined) {
            throw new Error(`Histogram bin index out of range: ${binIndex}`);
        }

        bins[binIndex] = currentBinCount + 1;
    }

    let entropy = 0;

    for (const count of bins) {
        if (count > 0) {
            const p = count / pixelCount;

            entropy -= p * Math.log2(p);
        }
    }

    return Math.min(1, Math.max(0, entropy / MAX_HISTOGRAM_ENTROPY));
}

function computeMeanGradient(rgb: Float32Array): number {
    const luminances = new Float32Array(IMAGE_SIZE * IMAGE_SIZE);

    for (let i = 0; i < IMAGE_SIZE * IMAGE_SIZE; i++) {
        const offset = i * 3;

        luminances[i] = relativeLuminance(
            readChannel(rgb, offset),
            readChannel(rgb, offset + 1),
            readChannel(rgb, offset + 2),
        );
    }

    let gradSum = 0;
    const interiorCount = (IMAGE_SIZE - 1) * (IMAGE_SIZE - 1);

    for (let y = 0; y < IMAGE_SIZE - 1; y++) {
        for (let x = 0; x < IMAGE_SIZE - 1; x++) {
            const idx = y * IMAGE_SIZE + x;
            const center = readChannel(luminances, idx);
            const right = readChannel(luminances, idx + 1);
            const down = readChannel(luminances, idx + IMAGE_SIZE);
            const dx = right - center;
            const dy = down - center;

            gradSum += Math.hypot(dx, dy);
        }
    }

    return gradSum / interiorCount;
}

/** Evaluate the automatic interestingness score and sub-metrics for a 64x64 sRGB image. */
export function scoreImage(rgb: Float32Array, rgbBytes: Uint8Array): ImageScore {
    const check = inspectNonDegenerate(rgb);

    if (!check.isNonDegenerate) {
        return {
            isNonDegenerate: false,
            failureReasons: check.failureReasons,
            ...(check.clippedRatio === undefined ? {} : { clippedRatio: check.clippedRatio }),
            ...(check.luminanceStd === undefined ? {} : { luminanceStd: check.luminanceStd }),
            ...(check.luminanceRange90 === undefined
                ? {}
                : { luminanceRange90: check.luminanceRange90 }),
            sComp: 0,
            sColor: 0,
            sGrad: 0,
            gBar: 0,
            sInt: 0,
        };
    }

    const compressed = deflateSync(rgbBytes);
    const deflateRatio = compressed.byteLength / rgbBytes.byteLength;
    const sComp = bellCurve(deflateRatio, DEFLATE_CENTER, DEFLATE_SIGMA);
    const sColor = computeColorRichness(rgb);
    const gBar = computeMeanGradient(rgb);
    const sGrad = bellCurve(gBar, GRADIENT_CENTER, GRADIENT_SIGMA);
    const sInt = Math.cbrt(sComp * sColor * sGrad);

    return {
        isNonDegenerate: true,
        failureReasons: [],
        ...(check.clippedRatio === undefined ? {} : { clippedRatio: check.clippedRatio }),
        ...(check.luminanceStd === undefined ? {} : { luminanceStd: check.luminanceStd }),
        ...(check.luminanceRange90 === undefined
            ? {}
            : { luminanceRange90: check.luminanceRange90 }),
        deflateRatio,
        sComp,
        sColor,
        sGrad,
        gBar,
        sInt,
    };
}

/**
 * Mean pairwise RMS distance across 8x8 RGB thumbnails (192 floats in [0, 1]). Returns 0 when fewer
 * than 2 non-degenerate thumbnails are present.
 */
export function computeSeedDiversity(thumbnails: readonly Float32Array[]): number {
    if (thumbnails.length < 2) {
        return 0;
    }

    const dims = THUMBNAIL_SIZE * THUMBNAIL_SIZE * 3;
    let totalDistance = 0;
    let pairCount = 0;

    for (const [i, a] of thumbnails.entries()) {
        if (a.length < dims) {
            throw new Error('Thumbnail buffer is shorter than 8x8x3');
        }

        for (const b of thumbnails.slice(i + 1)) {
            if (b.length < dims) {
                throw new Error('Thumbnail buffer is shorter than 8x8x3');
            }

            let sqSum = 0;

            for (let k = 0; k < dims; k++) {
                const diff = readChannel(a, k) - readChannel(b, k);

                sqSum += diff * diff;
            }

            totalDistance += Math.sqrt(sqSum / dims);
            pairCount++;
        }
    }

    return pairCount === 0 ? 0 : totalDistance / pairCount;
}

/** Aggregate per-seed image evaluations into grammar-level metrics and final Score(theta). */
export function scoreGrammar(images: readonly EvaluatedImage[]): GrammarScoreSummary {
    if (images.length === 0) {
        return {
            nonDegenerateRate: 0,
            meanComp: 0,
            meanColorRichness: 0,
            meanGradScore: 0,
            meanGradient: 0,
            meanInterestingness: 0,
            seedDiversity: 0,
            score: 0,
        };
    }

    let sIntSum = 0;
    let compSum = 0;
    let colorSum = 0;
    let gradScoreSum = 0;
    let gradSum = 0;
    let nonDegenerateCount = 0;
    const validThumbnails: Float32Array[] = [];

    for (const image of images) {
        if (!image.score.isNonDegenerate) {
            continue;
        }

        nonDegenerateCount++;
        sIntSum += image.score.sInt;
        compSum += image.score.sComp;
        colorSum += image.score.sColor;
        gradScoreSum += image.score.sGrad;
        gradSum += image.score.gBar;

        if (image.thumbnail !== undefined) {
            validThumbnails.push(image.thumbnail);
        }
    }

    const nonDegenerateRate = nonDegenerateCount / images.length;
    const meanInterestingness = sIntSum / images.length;
    const seedDiversity = computeSeedDiversity(validThumbnails);
    const diversityMultiplier = Math.min(1, seedDiversity / DIVERSITY_TARGET);
    const score = meanInterestingness * diversityMultiplier;

    return {
        nonDegenerateRate,
        meanComp: nonDegenerateCount === 0 ? 0 : compSum / nonDegenerateCount,
        meanColorRichness: nonDegenerateCount === 0 ? 0 : colorSum / nonDegenerateCount,
        meanGradScore: nonDegenerateCount === 0 ? 0 : gradScoreSum / nonDegenerateCount,
        meanGradient: nonDegenerateCount === 0 ? 0 : gradSum / nonDegenerateCount,
        meanInterestingness,
        seedDiversity,
        score,
    };
}
