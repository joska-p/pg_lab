import { describe, expect, it } from 'vite-plus/test';

import {
    computeOrbitHeadroom,
    computeReferenceOrbit,
    createAnchor,
    MAX_ORBIT_ITERATIONS,
    ORBIT_TEXTURE_HEIGHT,
    ORBIT_TEXTURE_WIDTH,
} from './referenceOrbit.ts';

describe('computeReferenceOrbit', () => {
    it('writes the known dyadic orbit of the initial anchor', () => {
        const orbit = computeReferenceOrbit(createAnchor(-0.5, 0), 0.75, 160);

        // z0 = 0, z1 = -0.5, z2 = -0.25, z3 = -0.4375.
        expect(orbit.texels.slice(0, 8)).toStrictEqual(
            new Float32Array([0, 0, -0.5, 0, -0.25, 0, -0.4375, 0]),
        );
        expect(orbit.texels).toHaveLength(ORBIT_TEXTURE_WIDTH * ORBIT_TEXTURE_HEIGHT * 2);
    });

    it('stops when an exterior orbit escapes', () => {
        // C = 2: z0 = 0, z1 = 2, z2 = 6 and |6|^2 > 4.
        const orbit = computeReferenceOrbit(createAnchor(2, 0), 0.75, 160);

        expect(orbit).toHaveLength(3);
        expect(orbit.texels.slice(0, 6)).toStrictEqual(new Float32Array([0, 0, 2, 0, 6, 0]));
    });

    it('caps an interior orbit at the iteration budget', () => {
        const budget = MAX_ORBIT_ITERATIONS;
        const orbit = computeReferenceOrbit(createAnchor(-0.5, 0), 0.75, budget);

        expect(orbit).toHaveLength(budget + 1);
    });
});

describe('computeOrbitHeadroom', () => {
    it('adds headroom while staying within the orbit capacity', () => {
        expect(computeOrbitHeadroom(160)).toBe(416);
        expect(computeOrbitHeadroom(4096)).toBe(6144);
        expect(computeOrbitHeadroom(MAX_ORBIT_ITERATIONS)).toBe(MAX_ORBIT_ITERATIONS);
    });
});
