import { describe, expect, it } from 'vite-plus/test';

import { getVignetteDistance } from './vignette.ts';

describe('post-process vignette', () => {
    it('gives equal physical offsets the same distance on a non-square canvas', () => {
        const landscapeResolution = [800, 400] as const;

        expect(getVignetteDistance([0.625, 0.5], landscapeResolution)).toBeCloseTo(0.25);
        expect(getVignetteDistance([0.5, 0.75], landscapeResolution)).toBeCloseTo(0.25);
    });
});
