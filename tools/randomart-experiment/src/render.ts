import { toSrgb } from '@repo/randomart-core/colors';
import type { ColorSpaceId } from '@repo/randomart-core/colors';
import { evaluate } from '@repo/randomart-core/evaluate';
import { generate } from '@repo/randomart-core/generate';
import type { Grammar } from '@repo/randomart-core/grammar';
import type { Seed } from '@repo/randomart-core/seed';

import { IMAGE_SIZE, THUMBNAIL_SIZE, scoreGrammar, scoreImage } from './scoring.ts';
import type { EvaluatedImage, GrammarScoreSummary, ImageScore } from './scoring.ts';

export const RENDER_CONFIG_VERSION = 'cpu-srgb-64x64-phase0-v1';

export interface RenderedSeed {
    readonly rgb: Float32Array;
    readonly rgbBytes: Uint8Array;
    readonly thumbnail: Float32Array;
    readonly thumbnailBytes: Uint8Array;
    readonly score: ImageScore;
}

function readChannel(rgb: Float32Array, offset: number): number {
    const value = rgb[offset];

    if (value === undefined) {
        throw new Error(`RGB buffer is missing channel at offset ${offset}`);
    }

    return value;
}

/**
 * Downsample a 64x64 sRGB float image to an 8x8 RGB thumbnail (192 values in [0, 1]) by averaging
 * each 8x8 block.
 */
export function downsampleThumbnail8x8(rgb: Float32Array): Float32Array {
    const block = IMAGE_SIZE / THUMBNAIL_SIZE;
    const blockPixels = block * block;
    const thumbnail = new Float32Array(THUMBNAIL_SIZE * THUMBNAIL_SIZE * 3);

    for (let ty = 0; ty < THUMBNAIL_SIZE; ty++) {
        for (let tx = 0; tx < THUMBNAIL_SIZE; tx++) {
            let rSum = 0;
            let gSum = 0;
            let bSum = 0;

            for (let dy = 0; dy < block; dy++) {
                const py = ty * block + dy;

                for (let dx = 0; dx < block; dx++) {
                    const px = tx * block + dx;
                    const offset = (py * IMAGE_SIZE + px) * 3;

                    rSum += readChannel(rgb, offset);
                    gSum += readChannel(rgb, offset + 1);
                    bSum += readChannel(rgb, offset + 2);
                }
            }

            const outOffset = (ty * THUMBNAIL_SIZE + tx) * 3;

            thumbnail[outOffset] = rSum / blockPixels;
            thumbnail[outOffset + 1] = gSum / blockPixels;
            thumbnail[outOffset + 2] = bSum / blockPixels;
        }
    }

    return thumbnail;
}

function toRgbByte(value: number): number {
    return Math.round(Math.max(0, Math.min(1, value)) * 255);
}

/** Evaluate a single (grammar, seed, space) at 64x64 sRGB on CPU. */
export function renderAndScoreSeed(
    grammar: Grammar,
    seed: Seed,
    space: ColorSpaceId,
): RenderedSeed {
    const expression = generate(grammar, seed);
    const pixelCount = IMAGE_SIZE * IMAGE_SIZE;
    const rgb = new Float32Array(pixelCount * 3);
    const rgbBytes = new Uint8Array(pixelCount * 3);

    for (let y = 0; y < IMAGE_SIZE; y++) {
        const ny = ((y + 0.5) / IMAGE_SIZE) * 2 - 1;

        for (let x = 0; x < IMAGE_SIZE; x++) {
            const nx = ((x + 0.5) / IMAGE_SIZE) * 2 - 1;
            const raw = evaluate(expression, { x: nx, y: ny, phase: 0 });
            const [r, g, b] = toSrgb(space, [raw.r, raw.g, raw.b]);
            const offset = (y * IMAGE_SIZE + x) * 3;

            rgb[offset] = r;
            rgb[offset + 1] = g;
            rgb[offset + 2] = b;
            rgbBytes[offset] = toRgbByte(r);
            rgbBytes[offset + 1] = toRgbByte(g);
            rgbBytes[offset + 2] = toRgbByte(b);
        }
    }

    const score = scoreImage(rgb, rgbBytes);
    const thumbnail = downsampleThumbnail8x8(rgb);
    const thumbnailBytes = new Uint8Array(thumbnail.length);

    for (const [i, value] of thumbnail.entries()) {
        thumbnailBytes[i] = toRgbByte(value);
    }

    return { rgb, rgbBytes, thumbnail, thumbnailBytes, score };
}

/** Evaluate a grammar synchronously on the main thread across all seeds. */
export function renderAndScoreGrammar(
    grammar: Grammar,
    space: ColorSpaceId,
    seeds: readonly Seed[],
): { readonly summary: GrammarScoreSummary; readonly tiles: readonly Uint8Array[] } {
    const evaluated: EvaluatedImage[] = [];
    const tiles: Uint8Array[] = [];

    for (const seed of seeds) {
        const rendered = renderAndScoreSeed(grammar, seed, space);

        evaluated.push({
            score: rendered.score,
            thumbnail: rendered.score.isNonDegenerate ? rendered.thumbnail : undefined,
        });
        tiles.push(rendered.rgbBytes);
    }

    return {
        summary: scoreGrammar(evaluated),
        tiles,
    };
}
