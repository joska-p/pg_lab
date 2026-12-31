import { describe, expect, it } from 'vite-plus/test';

import { PARTICLE_CAPACITY, spawnBurst } from './simulation';

describe('noise field burst capacity', () => {
    it('refuses new spawns instead of evicting live particles at capacity', () => {
        const full = spawnBurst([], { x: 10, y: 10 }, PARTICLE_CAPACITY, () => 0.5);
        const next = spawnBurst(full, { x: 20, y: 20 }, 5, () => 0.5);

        expect(next).toHaveLength(PARTICLE_CAPACITY);
        expect(next[0]).toBe(full[0]);
    });

    it('spawns only the remaining room when a burst overflows capacity', () => {
        const partial = spawnBurst([], { x: 10, y: 10 }, PARTICLE_CAPACITY - 2, () => 0.5);
        const next = spawnBurst(partial, { x: 20, y: 20 }, 5, () => 0.5);

        expect(next).toHaveLength(PARTICLE_CAPACITY);
        expect(next[0]).toBe(partial[0]);
    });
});
