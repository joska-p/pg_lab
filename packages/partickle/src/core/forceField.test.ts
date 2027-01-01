import { describe, expect, it } from 'vite-plus/test';

import type { ForceFieldContext, ForceSource } from './forceField';
import { sampleForceField } from './forceField';
import { sampleNoiseForce } from './noise';

const context: ForceFieldContext = {
    time: 1.5,
    pointer: { x: 140, y: 70 },
    center: { x: 100, y: 50 },
    viewport: { width: 200, height: 100 },
};

describe('force field', () => {
    it('sums the contributions of every force source', () => {
        const sources: readonly ForceSource[] = [
            { kind: 'vortex', strength: 520, radius: 220 },
            { kind: 'flow', strength: 160, scale: 0.008, speed: 1.4 },
            { kind: 'noise', strength: 720, scale: 0.0032, speed: 0.22 },
            { kind: 'pointer', strength: 760, radius: 220 },
        ];
        const combined = sampleForceField(sources, 120, 80, context);
        const separate = sources.map((source) => sampleForceField([source], 120, 80, context));
        const expected = separate.reduce(
            (total, force) => ({ x: total.x + force.x, y: total.y + force.y }),
            { x: 0, y: 0 },
        );

        expect(combined.x).toBeCloseTo(expected.x);
        expect(combined.y).toBeCloseTo(expected.y);
    });

    it('ignores pointer sources when no pointer is present', () => {
        const sources: readonly ForceSource[] = [{ kind: 'pointer', strength: 760, radius: 220 }];

        expect(sampleForceField(sources, 120, 80, { ...context, pointer: null })).toEqual({
            x: 0,
            y: 0,
        });
    });

    it('evaluates noise sources with scale, speed and strength', () => {
        const sources: readonly ForceSource[] = [
            { kind: 'noise', strength: 720, scale: 0.0032, speed: 0.22 },
        ];
        const force = sampleForceField(sources, 120, 80, context);
        const expected = sampleNoiseForce(120, 80, context.time, {
            scale: 0.0032,
            speed: 0.22,
            strength: 720,
        });

        expect(force.x).toBeCloseTo(expected.x, 10);
        expect(force.y).toBeCloseTo(expected.y, 10);
    });

    it('ignores zero-strength noise sources', () => {
        const sources: readonly ForceSource[] = [
            { kind: 'noise', strength: 0, scale: 0.0032, speed: 0.22 },
        ];

        expect(sampleForceField(sources, 120, 80, context)).toEqual({ x: 0, y: 0 });
    });
});
