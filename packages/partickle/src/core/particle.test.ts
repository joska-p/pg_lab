import { describe, expect, it } from 'vite-plus/test';

import {
    appearanceFraction,
    createParticle,
    cullForLifecycle,
    isParticleOutside,
    stepParticles,
} from './particle';
import type { Viewport } from './types';

const forces = { gravity: 0, drag: 0, wind: 0 };
const viewport: Viewport = { width: 200, height: 100 };

describe('particle lifecycle', () => {
    it('removes timed particles at the end of their lifetime', () => {
        const particle = createParticle(100, 50, 0, 0, 1);

        const alive = stepParticles([particle], 0.5, forces);

        expect(alive).toHaveLength(1);

        const gone = stepParticles([particle], 1, forces);

        expect(gone).toHaveLength(0);
    });

    it('keeps persistent particles inside the viewport regardless of age', () => {
        const particle = { ...createParticle(100, 50, 0, 0, 0), age: 12345 };

        const alive = stepParticles(
            [particle],
            10,
            forces,
            undefined,
            cullForLifecycle('persistent'),
            viewport,
        );

        expect(alive).toHaveLength(1);
        expect(alive[0]?.age).toBe(12355);
    });

    it('removes persistent particles only after they leave the viewport', () => {
        const inside = { ...createParticle(100, 50, 0, 0, 0), age: 12345 };
        const outsideX = { ...createParticle(300, 50, 0, 0, 0), age: 12345 };
        const outsideY = { ...createParticle(100, -1, 0, 0, 0), age: 12345 };

        const alive = stepParticles(
            [inside, outsideX, outsideY],
            10,
            forces,
            undefined,
            cullForLifecycle('persistent'),
            viewport,
        );

        expect(alive).toMatchObject([{ x: 100, y: 50, age: 12355 }]);
        expect(isParticleOutside(inside, viewport)).toBe(false);
        expect(isParticleOutside(outsideX, viewport)).toBe(true);
        expect(isParticleOutside(outsideY, viewport)).toBe(true);
    });

    it('culls particles by the requested lifecycle policy', () => {
        const inside = { ...createParticle(100, 50, 0, 0, 0), age: 12345 };
        const outside = createParticle(300, 50, 0, 0, 1);

        const culled = stepParticles(
            [inside, outside],
            10,
            forces,
            undefined,
            isParticleOutside,
            viewport,
        );

        expect(culled).toMatchObject([{ x: 100, age: 12355 }]);
    });

    it('decouples persistent appearance from age and lifetime', () => {
        const timed = { ...createParticle(0, 0, 0, 0, 4), age: 2 };
        const noLifetime = { ...createParticle(0, 0, 0, 0, 0), age: 999 };
        const infiniteLifetime = { ...createParticle(0, 0, 0, 0, Infinity), age: 999 };

        expect(appearanceFraction(timed, 'timed')).toBe(0.5);
        expect(appearanceFraction(noLifetime, 'persistent')).toBe(0.5);
        expect(appearanceFraction(infiniteLifetime, 'persistent')).toBe(0.5);
    });
});
