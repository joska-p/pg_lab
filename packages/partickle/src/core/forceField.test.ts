import { describe, expect, it } from 'vite-plus/test';

import type { ForceFieldContext, ForceSource } from './forceField';
import { sampleForceField } from './forceField';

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
});
