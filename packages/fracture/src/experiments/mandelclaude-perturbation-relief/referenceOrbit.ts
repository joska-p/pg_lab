const FIXED_POINT_FRACTION_BITS = 1000;
const GUARD_BITS = 80;

/** Maximum zoom before the float32 view uniforms lose map scale. */
export const MAX_ZOOM = 1e35;

/** Row width of the uploaded reference-orbit texture. */
export const ORBIT_TEXTURE_WIDTH = 512;

/** Fixed orbit capacity, enough for `maxIterationsForZoom(MAX_ZOOM)`. */
export const MAX_ORBIT_ITERATIONS = 8192;

export const ORBIT_TEXTURE_HEIGHT = Math.ceil((MAX_ORBIT_ITERATIONS + 1) / ORBIT_TEXTURE_WIDTH);

export const ORBIT_TEXEL_COUNT = ORBIT_TEXTURE_WIDTH * ORBIT_TEXTURE_HEIGHT * 2;

/** Dyadic fixed-point point; the stored integer is the real value times 2^1000. */
export interface Anchor {
    readonly x: bigint;
    readonly y: bigint;
}

export interface ReferenceOrbit {
    readonly texels: Float32Array;
    /** Number of valid orbit points, including the starting zero. */
    readonly length: number;
}

function toFixedPoint(value: number): bigint {
    const scaled = value * 2 ** FIXED_POINT_FRACTION_BITS;

    if (!Number.isFinite(scaled)) {
        throw new RangeError(`Value ${value} is out of range for the anchor.`);
    }

    return BigInt(Math.round(scaled));
}

export function createAnchor(x: number, y: number): Anchor {
    return { x: toFixedPoint(x), y: toFixedPoint(y) };
}

export function offsetAnchor(anchor: Anchor, dx: number, dy: number): Anchor {
    return { x: anchor.x + toFixedPoint(dx), y: anchor.y + toFixedPoint(dy) };
}

export function maxIterationsForZoom(zoom: number): number {
    const zoomBits = Math.log2(Math.max(1, zoom));

    return Math.min(MAX_ORBIT_ITERATIONS, Math.max(160, Math.floor(160 + 60 * zoomBits)));
}

const ORBIT_HEADROOM_RATIO = 1.5;
const ORBIT_HEADROOM_MIN_ITERATIONS = 256;

/**
 * Computes the iteration capacity to request so small budget increases reuse the uploaded orbit
 * instead of recomputing it.
 */
export function computeOrbitHeadroom(iterations: number): number {
    const withRatio = Math.ceil(iterations * ORBIT_HEADROOM_RATIO);
    const withMinimum = iterations + ORBIT_HEADROOM_MIN_ITERATIONS;

    return Math.min(MAX_ORBIT_ITERATIONS, Math.max(withMinimum, withRatio));
}

function orbitFractionBits(zoom: number): number {
    const zoomBits = Math.ceil(Math.log2(Math.max(1, zoom)));

    return Math.min(FIXED_POINT_FRACTION_BITS, zoomBits + GUARD_BITS);
}

/**
 * Computes the reference orbit z -> z^2 + c for the anchor in exact BigInt fixed-point, then rounds
 * each point to float32 for the texture. Stops once |z|^2 > 4 or the budget is spent.
 */
export function computeReferenceOrbit(
    anchor: Anchor,
    zoom: number,
    maxIterations: number,
): ReferenceOrbit {
    if (!Number.isInteger(maxIterations) || maxIterations < 0) {
        throw new RangeError(`maxIterations must be a nonnegative integer, got ${maxIterations}.`);
    }

    if (maxIterations > MAX_ORBIT_ITERATIONS) {
        throw new RangeError(
            `maxIterations ${maxIterations} exceeds the orbit capacity ${MAX_ORBIT_ITERATIONS}.`,
        );
    }

    const fractionBits = orbitFractionBits(zoom);
    const shift = BigInt(FIXED_POINT_FRACTION_BITS - fractionBits);
    const cx = anchor.x >> shift;
    const cy = anchor.y >> shift;
    const escapeLimit = 4n << BigInt(2 * fractionBits);
    const scale = 2 ** fractionBits;
    const capacity = maxIterations + 1;
    const texels = new Float32Array(ORBIT_TEXEL_COUNT);

    let x = 0n;
    let y = 0n;
    let length = 0;

    for (let index = 0; index < capacity; index++) {
        texels[2 * index] = Number(x) / scale;
        texels[2 * index + 1] = Number(y) / scale;
        length = index + 1;

        const xSquared = x * x;
        const ySquared = y * y;

        if (xSquared + ySquared > escapeLimit) {
            break;
        }

        y = ((2n * x * y) >> BigInt(fractionBits)) + cy;
        x = ((xSquared - ySquared) >> BigInt(fractionBits)) + cx;
    }

    return {
        texels,
        length,
    };
}
