import { describe, expect, it } from 'vite-plus/test';

import { computeReferenceOrbit, createAnchor, ORBIT_TEXTURE_WIDTH } from './referenceOrbit.ts';

// Initial view of the Experiment (mandelclaude-pertubation/Experiment.tsx).
const INITIAL_ANCHOR_X = -0.5;
const INITIAL_ANCHOR_Y = 0;
const INITIAL_ZOOM = 0.75;
const MAX_ITERATIONS = 160;

describe('computeReferenceOrbit', () => {
    it('starts at zero and follows the known dyadic orbit of the initial anchor', () => {
        const orbit = computeReferenceOrbit(
            createAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y),
            INITIAL_ZOOM,
            MAX_ITERATIONS,
        );

        // z0 = 0, z1 = C = -0.5, z2 = C^2 + C = -0.25, z3 = 0.0625 - 0.5 = -0.4375.
        // All values are exact dyadic rationals, so float32 storage is lossless here.
        expect(orbit.data.slice(0, 8)).toStrictEqual(
            new Float32Array([0, 0, -0.5, 0, -0.25, 0, -0.4375, 0]),
        );
    });

    it('caps the length inside the set and spans several texture rows at the production width', () => {
        const orbit = computeReferenceOrbit(
            createAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y),
            INITIAL_ZOOM,
            MAX_ITERATIONS,
        );

        expect(orbit).toHaveLength(MAX_ITERATIONS + 1);
        expect(orbit.width).toBe(ORBIT_TEXTURE_WIDTH);
        expect(orbit.height).toBeGreaterThan(1);
        expect(orbit.data).toHaveLength(orbit.width * orbit.height * 2);
    });

    it('stops at escape for an exterior anchor', () => {
        // C = 2: z0 = 0, z1 = 2 (|z|^2 = 4, not > 4), z2 = 6 escapes.
        const orbit = computeReferenceOrbit(createAnchor(2, 0), INITIAL_ZOOM, MAX_ITERATIONS);

        expect(orbit).toHaveLength(3);
        expect(orbit.data.slice(0, 6)).toStrictEqual(new Float32Array([0, 0, 2, 0, 6, 0]));
    });
});
