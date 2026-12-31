import { describe, expect, it } from 'vite-plus/test';

import { MAX_PARTICLES, spawnBurst } from './simulation';

describe('noise field burst capacity', () => {
    it('refuses new spawns instead of evicting live particles at capacity', () => {
        const full = spawnBurst([], { x: 10, y: 10 }, MAX_PARTICLES, () => 0.5);
        const next = spawnBurst(full, { x: 20, y: 20 }, 5, () => 0.5);

        expect(next).toHaveLength(MAX_PARTICLES);
        expect(next[0]).toBe(full[0]);
    });

    it('spawns only the remaining room when a burst overflows capacity', () => {
        const partial = spawnBurst([], { x: 10, y: 10 }, MAX_PARTICLES - 2, () => 0.5);
        const next = spawnBurst(partial, { x: 20, y: 20 }, 5, () => 0.5);

        expect(next).toHaveLength(MAX_PARTICLES);
        expect(next[0]).toBe(partial[0]);
    });
});
