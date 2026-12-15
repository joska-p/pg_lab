/**
 * Largeur des rangées de la texture d'orbite uploadée. Le shader en dérive la largeur réelle via
 * textureSize(uRefOrbit, 0) : aucune constante dupliquée côté GLSL ne peut diverger.
 */
export const ORBIT_TEXTURE_WIDTH = 2048;

/**
 * Nombre de bits fractionnaires de l'ancre. 2^1000 reste représentable en double, ce qui permet une
 * conversion exacte double → BigInt. Cela plafonne le zoom vers 1e250 (voir MAX_ZOOM).
 */
const ANCHOR_FRAC = 1000;

/** Marge de bits au-dessus de log2(zoom) pour la précision de l'orbite de référence. */
const GUARD_BITS = 80;

export const MAX_ZOOM = 1e250;

/** Point en virgule fixe : valeur réelle × 2^ANCHOR_FRAC. */
export interface Anchor {
    readonly x: bigint;
    readonly y: bigint;
}

function doubleToFixed(value: number): bigint {
    // Multiplier par une puissance de 2 est exact en double ; si le résultat est entier, BigInt()
    // est exact. Math.round ne perd que des bits sous la résolution 2^-ANCHOR_FRAC.
    const scaled = value * 2 ** ANCHOR_FRAC;
    if (!Number.isFinite(scaled)) {
        throw new RangeError(`Value ${value} is out of range for the anchor.`);
    }
    return BigInt(Math.round(scaled));
}

export function createAnchor(x: number, y: number): Anchor {
    return { x: doubleToFixed(x), y: doubleToFixed(y) };
}

/** Ancre déplacée de (dx, dy), des doubles petits donc exacts. */
export function offsetAnchor(anchor: Anchor, dx: number, dy: number): Anchor {
    return { x: anchor.x + doubleToFixed(dx), y: anchor.y + doubleToFixed(dy) };
}

export function maxIterationsForZoom(zoom: number): number {
    const bits = Math.log2(Math.max(1, zoom));
    return Math.min(20000, Math.max(160, Math.floor(160 + 60 * bits)));
}

function fractionBitsForZoom(zoom: number): number {
    return Math.min(ANCHOR_FRAC, Math.ceil(Math.log2(Math.max(1, zoom))) + GUARD_BITS);
}

export interface ReferenceOrbit {
    /** Width × height texels RG (x, y), prêts pour uploadResource. */
    readonly data: Float32Array;
    readonly width: number;
    readonly height: number;
    /** Nombre de points valides (n + 1) → uniform uRefLength. */
    readonly length: number;
}

/**
 * Orbite de z → z² + C avec C = ancre, en virgule fixe BigInt, arrondie en float32 pour le GPU.
 * S'arrête à l'échappement (|z|² > 4) ou après maxIterations.
 */
export function computeReferenceOrbit(
    anchor: Anchor,
    zoom: number,
    maxIterations: number,
): ReferenceOrbit {
    const frac = fractionBitsForZoom(zoom);
    const F = BigInt(frac);
    const shift = BigInt(ANCHOR_FRAC - frac);
    const cx = anchor.x >> shift;
    const cy = anchor.y >> shift;
    const limit = 4n << (2n * F); // 4 à l'échelle 2^(2·frac), comparé à x² + y²
    const scale = 2 ** frac;

    const capacity = maxIterations + 1;
    const width = ORBIT_TEXTURE_WIDTH;
    const height = Math.max(1, Math.ceil(capacity / width));
    const data = new Float32Array(width * height * 2);

    let x = 0n;
    let y = 0n;
    let count = 0;
    for (let n = 0; n < capacity; n++) {
        data[2 * n] = Number(x) / scale;
        data[2 * n + 1] = Number(y) / scale;
        count = n + 1;

        const x2 = x * x;
        const y2 = y * y;
        if (x2 + y2 > limit) {
            break;
        }
        y = ((2n * x * y) >> F) + cy;
        x = ((x2 - y2) >> F) + cx;
    }

    return { data, width, height, length: count };
}
