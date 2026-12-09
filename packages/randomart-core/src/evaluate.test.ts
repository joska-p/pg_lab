import { describe, expect, it } from 'vite-plus/test';

import { evaluate } from './evaluate';
import { generate } from './generate';
import type { Point } from './ops';
import { EPS, SEEDS, seedOf, SIZE_GRAMMARS } from './testing/fixtures';

const CHANNELS = ['r', 'g', 'b'] as const;

/** Deterministic probes covering the corners and the interior of [-1, 1]², at several phases. */
const PROBE_POINTS: readonly Point[] = [-1, 0, 1].flatMap((x) =>
    [-1, 0, 0.63].map((y) => ({ x, y, phase: (x + y + 2) / 4 })),
);

describe('evaluate', () => {
    it('keeps every evaluated channel finite and inside [-1, 1]', () => {
        for (const grammar of SIZE_GRAMMARS) {
            for (const seed of SEEDS) {
                const expression = generate(grammar, seedOf(seed));

                for (const point of PROBE_POINTS) {
                    const rgb = evaluate(expression, point);

                    for (const channel of CHANNELS) {
                        const value = rgb[channel];

                        expect(Number.isFinite(value)).toBe(true);
                        expect(value).toBeGreaterThanOrEqual(-1 - EPS);
                        expect(value).toBeLessThanOrEqual(1 + EPS);
                    }
                }
            }
        }
    });
});
