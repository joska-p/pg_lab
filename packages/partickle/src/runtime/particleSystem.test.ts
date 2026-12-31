import { describe, expect, it } from 'vite-plus/test';

import type { PresetDefinition } from '../core/preset';
import type { Viewport } from '../core/types';
import { createParticleSystem } from './particleSystem';

const viewport: Viewport = { width: 200, height: 100 };

const BASE_PRESET: PresetDefinition = {
    id: 'test',
    label: 'Test',
    emitRate: 1,
    forces: { gravity: 0, drag: 0, wind: 0 },
    emitter: {
        angle: 0,
        spread: 0,
        speed: { min: 0, max: 0 },
        lifetime: { min: 2, max: 2 },
        originSpreadX: 0,
    },
    originY: 0.5,
    stops: [{ r: 255, g: 255, b: 255 }],
    startRadius: 4,
    endRadius: 4,
    peakAlpha: 1,
    blendMode: 'source-over',
    background: '#000000',
};

describe('particle system lifecycle', () => {
    it('keeps persistent particles alive beyond their lifetime until they leave the viewport', () => {
        const preset: PresetDefinition = { ...BASE_PRESET, lifecycle: 'persistent' };
        const system = createParticleSystem(() => 0.5);

        system.advance(1, preset, viewport);
        system.advance(100, preset, viewport, { emitRate: 0 });

        expect(system.particles).toHaveLength(1);
        expect(system.particles[0]?.age).toBe(101);

        system.advance(1, preset, viewport, { emitRate: 0, forces: { wind: 300 } });

        expect(system.particles).toHaveLength(0);
    });

    it('removes timed particles at the end of their lifetime', () => {
        const system = createParticleSystem(() => 0.5);

        system.advance(1, BASE_PRESET, viewport);

        expect(system.particles).toHaveLength(1);

        system.advance(1, BASE_PRESET, viewport, { emitRate: 0 });

        expect(system.particles).toHaveLength(0);
    });

    it('derives timed capacity from the overridden emit rate', () => {
        const system = createParticleSystem(() => 0.5);

        system.advance(1, BASE_PRESET, viewport, { emitRate: 10 });

        expect(system.capacity).toBe(23);
        expect(system.particles).toHaveLength(10);
    });

    it('refuses new spawns at capacity without evicting live particles', () => {
        const preset: PresetDefinition = {
            ...BASE_PRESET,
            lifecycle: 'persistent',
            capacity: 2,
            emitRate: 10,
        };
        const system = createParticleSystem(() => 0.5);

        system.advance(1, preset, viewport);

        expect(system.capacity).toBe(2);
        expect(system.particles).toHaveLength(2);
        expect(system.particles.map((particle) => particle.age)).toEqual([1, 1]);

        system.advance(1, preset, viewport);

        expect(system.particles).toHaveLength(2);
        expect(system.particles.map((particle) => particle.age)).toEqual([2, 2]);
    });
});
