import { describe, expect, it } from 'vite-plus/test';

import type { EmitterConfig } from './emitter';
import { spawnBurst } from './emitter';

const emitter: EmitterConfig = {
    angle: 0,
    spread: 0,
    speed: { min: 10, max: 10 },
    lifetime: { min: 2, max: 2 },
    originSpreadX: 0,
};

describe('burst emitter', () => {
    it('spawns particles from an arbitrary origin using the emitter configuration', () => {
        const particles = spawnBurst({ x: 40, y: 25 }, emitter, 2, () => 0.5);

        expect(particles).toHaveLength(2);
        expect(particles).toMatchObject([
            { x: 40, y: 25, vx: 10, vy: 0, lifetime: 2 },
            { x: 40, y: 25, vx: 10, vy: 0, lifetime: 2 },
        ]);
    });

    it('spawns nothing for a non-positive or fractional count below one', () => {
        expect(spawnBurst({ x: 0, y: 0 }, emitter, 0, () => 0.5)).toEqual([]);
        expect(spawnBurst({ x: 0, y: 0 }, emitter, -3, () => 0.5)).toEqual([]);
        expect(spawnBurst({ x: 0, y: 0 }, emitter, 0.5, () => 0.5)).toEqual([]);
    });
});
