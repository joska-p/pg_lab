import { describe, expect, it } from 'vite-plus/test';

import updateVertexShaderSource from '../engine/gpu/gpuUpdate.vert.glsl?raw';
import { createPermutation, perlinNoise3D, sampleNoiseForce } from './noise';

const config = { scale: 0.0032, speed: 0.22, strength: 720 };

describe('cpu/gpu permutation parity', () => {
    it('matches the GLSL permutation table byte for byte', () => {
        const match = /const float PERMUTATION\[256\] = float\[256\]\((?<table>[^;]+)\);/u.exec(
            updateVertexShaderSource,
        );
        const table = match?.groups?.['table'];

        if (table === undefined) {
            throw new Error('GLSL permutation table not found in shader source');
        }

        const expected = createPermutation(0x51f15e);
        const entries = table.split(',');

        expect(expected).toHaveLength(256);
        expect(entries).toHaveLength(expected.length);
        entries.forEach((entry, index) => {
            expect(Number.parseFloat(entry)).toBe(expected[index]);
        });
    });
});

describe('perlin noise', () => {
    it('is deterministic for a given coordinate', () => {
        expect(perlinNoise3D(1.7, -2.3, 0.9)).toBe(perlinNoise3D(1.7, -2.3, 0.9));
    });

    it('stays within [-1, 1] across a sampled grid', () => {
        for (let z = 0; z <= 2; z += 0.5) {
            for (let y = -10; y <= 10; y += 1.37) {
                for (let x = -10; x <= 10; x += 1.73) {
                    const value = perlinNoise3D(x, y, z);

                    expect(value).toBeGreaterThanOrEqual(-1);
                    expect(value).toBeLessThanOrEqual(1);
                }
            }
        }
    });

    it('wraps coordinates modulo 256, including negative values', () => {
        const x = 1.25;
        const y = -2.5;
        const z = 3.75;

        expect(perlinNoise3D(x - 256, y + 256, z - 512)).toBe(perlinNoise3D(x, y, z));
    });

    it('varies smoothly between neighboring coordinates', () => {
        const step = 0.01;

        for (let i = 0; i < 50; i += 1) {
            const x = i * 0.7;
            const y = i * 0.31;
            const a = perlinNoise3D(x, y, 0.5);
            const b = perlinNoise3D(x + step, y + step, 0.5);

            expect(Math.abs(b - a)).toBeLessThan(0.05);
        }
    });
});

describe('noise force', () => {
    it('is deterministic for a given position and time', () => {
        expect(sampleNoiseForce(120, 80, 1.5, config)).toEqual(
            sampleNoiseForce(120, 80, 1.5, config),
        );
    });

    it('scales linearly with strength', () => {
        const base = sampleNoiseForce(120, 80, 1.5, config);
        const doubled = sampleNoiseForce(120, 80, 1.5, {
            ...config,
            strength: config.strength * 2,
        });

        expect(doubled.x).toBeCloseTo(base.x * 2);
        expect(doubled.y).toBeCloseTo(base.y * 2);
    });

    it('evolves over time', () => {
        const a = sampleNoiseForce(120, 80, 1.5, config);
        const b = sampleNoiseForce(120, 80, 30, config);

        expect(b.x).not.toBeCloseTo(a.x, 3);
    });
});
