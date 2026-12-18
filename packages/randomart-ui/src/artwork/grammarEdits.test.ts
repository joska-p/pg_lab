import {
    MAX_WEIGHT,
    createGrammar,
    getGrammarPreset,
    isOnlyNonTerminal,
    isOnlyTerminal,
    minimumNodes,
    weightOf,
} from '@repo/randomart-core/grammar';
import { OP_NAMES } from '@repo/randomart-core/ops';
import { createRng } from '@repo/randomart-core/rng';
import { createSeed } from '@repo/randomart-core/seed';
import { describe, expect, it } from 'vite-plus/test';

import {
    withMaxDepth,
    withMaxNodes,
    withMinDepth,
    withShareDepth,
    withWeight,
} from './grammarEdits';

describe('withMinDepth / withMaxNodes (G1: weights {add:1, x:1}, minDepth 2, maxDepth 8, maxNodes 25)', () => {
    const G1 = createGrammar({
        weights: { add: 1, x: 1 },
        minDepth: 2,
        maxDepth: 8,
        maxNodes: 25,
        shareDepth: 0,
    });

    it('clamps minDepth to the feasible ceiling without moving maxDepth', () => {
        const next = withMinDepth(G1, 8);

        expect(next.minDepth).toBe(4); // Depth 4 needs 15 nodes, which fits in 25; depth 5 needs 31, which is too many.
        expect(next.maxDepth).toBe(8);
    });

    it('raises maxNodes to the minimum budget', () => {
        const next = withMaxNodes(withMinDepth(G1, 4), 5);

        expect(next.maxNodes).toBe(15); // The smallest tree at depth 4 has 15 nodes.
    });
});

describe('default preset (minDepth 2, maxDepth 5, maxNodes 25, shareDepth 2)', () => {
    const g = getGrammarPreset('default').grammar;

    it('withMaxDepth(1) pulls minDepth and shareDepth down to 1', () => {
        const next = withMaxDepth(g, 1);

        expect(next.minDepth).toBe(1);
        expect(next.maxDepth).toBe(1);
        expect(next.shareDepth).toBe(1);
    });

    it('withMinDepth(7) pushes maxDepth up, keeps shareDepth', () => {
        const next = withMinDepth(g, 7);

        expect(next.minDepth).toBe(7);
        expect(next.maxDepth).toBe(7);
        expect(next.shareDepth).toBe(2);
    });
});

describe('withWeight (G2: weights {neg:1, mix:1, x:1}, minDepth 5, maxDepth 6, maxNodes 10)', () => {
    const G2 = createGrammar({
        weights: { neg: 1, mix: 1, x: 1 },
        minDepth: 5,
        maxDepth: 6,
        maxNodes: 10,
        shareDepth: 0,
    });

    it('removing the last unary operator lowers minDepth to 2', () => {
        const next = withWeight(G2, 'neg', 0);

        expect(next.minDepth).toBe(2); // With only "mix" operators, depth 3 needs 13 nodes (too many for 10) but depth 2 needs only 4.
        expect(weightOf(next, 'neg')).toBe(0);
    });
});

describe('deterministic random walk over the five edits', () => {
    it('never produces an infeasible grammar', () => {
        const rng = createRng(createSeed('walk'));
        let grammar = getGrammarPreset('default').grammar;

        for (let i = 0; i < 500; i++) {
            switch (rng.int(5)) {
                case 0: {
                    const name = rng.pick(OP_NAMES);
                    const low =
                        isOnlyTerminal(grammar, name) || isOnlyNonTerminal(grammar, name) ? 1 : 0;

                    grammar = withWeight(grammar, name, low + rng.int(MAX_WEIGHT - low + 1));
                    break;
                }

                case 1: {
                    grammar = withMinDepth(grammar, 1 + rng.int(8));
                    break;
                }

                case 2: {
                    grammar = withMaxDepth(grammar, 1 + rng.int(10));
                    break;
                }

                case 3: {
                    grammar = withMaxNodes(grammar, 4 + rng.int(97));
                    break;
                }

                case 4: {
                    grammar = withShareDepth(grammar, rng.int(grammar.maxDepth + 1));
                    break;
                }
            }

            // Each edit fixes the values it touches on its own, so the grammar stays valid.
            expect(minimumNodes(grammar)).toBeLessThanOrEqual(grammar.maxNodes);
            expect(grammar.minDepth).toBeLessThanOrEqual(grammar.maxDepth);
        }
    });
});
