import { lerp } from './color';
import type { Point } from './types';

export interface NoiseForceConfig {
    readonly scale: number;
    readonly speed: number;
    readonly strength: number;
}

function requirePermutationValue(values: ArrayLike<number>, index: number): number {
    const value = values[index];

    if (value === undefined) {
        throw new RangeError(`Permutation index ${index} out of bounds`);
    }

    return value;
}

export function createPermutation(seed: number): Uint8Array {
    const values = Array.from({ length: 256 }, (_, index) => index);
    let state = seed >>> 0;

    for (let index = 255; index > 0; index -= 1) {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        const swapIndex = state % (index + 1);
        const current = requirePermutationValue(values, index);
        const swap = requirePermutationValue(values, swapIndex);

        values[index] = swap;
        values[swapIndex] = current;
    }

    const permutation = new Uint8Array(256);

    for (const [index, value] of values.entries()) {
        permutation[index] = value;
    }

    return permutation;
}

const PERMUTATION = createPermutation(0x51f15e);

function fade(t: number): number {
    return t * t * t * (t * (t * 6 - 15) + 10);
}

function gradient(hash: number, x: number, y: number, z: number): number {
    const h = hash & 15;
    const u = h < 8 ? x : y;
    let v = z;

    if (h < 4) {
        v = y;
    } else if (h === 12 || h === 14) {
        v = x;
    }

    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
}

function permute(index: number): number {
    return requirePermutationValue(PERMUTATION, index & 255);
}

export function perlinNoise3D(x: number, y: number, z: number): number {
    const floorX = Math.floor(x);
    const floorY = Math.floor(y);
    const floorZ = Math.floor(z);
    const X = floorX & 255;
    const Y = floorY & 255;
    const Z = floorZ & 255;
    const xf = x - floorX;
    const yf = y - floorY;
    const zf = z - floorZ;
    const u = fade(xf);
    const v = fade(yf);
    const w = fade(zf);

    const A = permute(X) + Y;
    const AA = permute(A) + Z;
    const AB = permute(A + 1) + Z;
    const B = permute(X + 1) + Y;
    const BA = permute(B) + Z;
    const BB = permute(B + 1) + Z;

    const x1 = lerp(
        lerp(gradient(permute(AA), xf, yf, zf), gradient(permute(BA), xf - 1, yf, zf), u),
        lerp(gradient(permute(AB), xf, yf - 1, zf), gradient(permute(BB), xf - 1, yf - 1, zf), u),
        v,
    );
    const x2 = lerp(
        lerp(
            gradient(permute(AA + 1), xf, yf, zf - 1),
            gradient(permute(BA + 1), xf - 1, yf, zf - 1),
            u,
        ),
        lerp(
            gradient(permute(AB + 1), xf, yf - 1, zf - 1),
            gradient(permute(BB + 1), xf - 1, yf - 1, zf - 1),
            u,
        ),
        v,
    );

    return Math.max(-1, Math.min(1, lerp(x1, x2, w)));
}

export function sampleNoiseForce(
    x: number,
    y: number,
    time: number,
    config: NoiseForceConfig,
): Point {
    const nx = x * config.scale;
    const ny = y * config.scale;
    const nz = time * config.speed;
    const angle = perlinNoise3D(nx, ny, nz) * Math.PI * 2;
    const magnitude = perlinNoise3D(nx + 19.7, ny - 11.3, nz + 7.1);
    const force = magnitude * config.strength;

    return {
        x: Math.cos(angle) * force,
        y: Math.sin(angle) * force,
    };
}
