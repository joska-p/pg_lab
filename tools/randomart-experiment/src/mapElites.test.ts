import { getGrammarPreset, MAX_WEIGHT } from '@repo/randomart-core/grammar';
import { OP_NAMES } from '@repo/randomart-core/ops';
import { createRng } from '@repo/randomart-core/rng';
import { createSeed } from '@repo/randomart-core/seed';
import { describe, expect, it } from 'vite-plus/test';

import { ARCHIVE_GRID_SIZE, MapElitesArchive, mutateGrammarWeights } from './mapElites.ts';
import type { GrammarScoreSummary } from './scoring.ts';

function createSummary(
    score: number,
    meanColorRichness: number,
    meanGradient: number,
): GrammarScoreSummary {
    return {
        nonDegenerateRate: 1,
        meanComp: score,
        meanColorRichness,
        meanGradScore: score,
        meanGradient,
        meanInterestingness: score,
        seedDiversity: 0.2,
        score,
    };
}

describe('MapElitesArchive', () => {
    it('bins descriptors into 5x5 grid and keeps only strictly better elites per cell', () => {
        const archive = new MapElitesArchive();
        const base = getGrammarPreset('default').grammar;
        const prism = getGrammarPreset('prism').grammar;

        expect(ARCHIVE_GRID_SIZE).toBe(5);

        const inserted1 = archive.tryInsert('init-0', base, createSummary(0.25, 0.45, 0.02), {
            source: 'init',
        });

        expect(inserted1).toBe(true);
        expect(archive.coveredCount()).toBe(1);

        // Lower score in the same cell must not replace the elite
        const insertedWorse = archive.tryInsert('mut-1', prism, createSummary(0.2, 0.48, 0.021), {
            source: 'mutation',
            parentId: 'init-0',
            step: 1,
        });

        expect(insertedWorse).toBe(false);
        expect(archive.elites()[0]?.summary.score).toBe(0.25);

        // Higher score in the same cell replaces the elite
        const insertedBetter = archive.tryInsert('mut-2', prism, createSummary(0.42, 0.48, 0.021), {
            source: 'mutation',
            parentId: 'init-0',
            step: 2,
        });

        expect(insertedBetter).toBe(true);
        expect(archive.coveredCount()).toBe(1);
        expect(archive.elites()[0]?.summary.score).toBe(0.42);
        expect(archive.elites()[0]?.grammar).toBe(prism);
        expect(archive.elites()[0]?.id).toBe('mut-2');
        expect(archive.elites()[0]?.lineage).toEqual({
            source: 'mutation',
            parentId: 'init-0',
            step: 2,
        });

        // Different cell increases coverage
        const insertedOtherCell = archive.tryInsert('init-1', base, createSummary(0.3, 0.7, 0.05), {
            source: 'init',
        });

        expect(insertedOtherCell).toBe(true);
        expect(archive.coveredCount()).toBe(2);
    });
});

describe('mutateGrammarWeights', () => {
    it('produces feasible grammars with integer weights in [0, MAX_WEIGHT] and preserved structure', () => {
        const rng = createRng(createSeed('mutation-test-seed'));
        const base = getGrammarPreset('default').grammar;

        for (let i = 0; i < 50; i++) {
            const mutated = mutateGrammarWeights(base, rng);

            expect(mutated.minDepth).toBe(base.minDepth);
            expect(mutated.maxDepth).toBe(base.maxDepth);
            expect(mutated.maxNodes).toBe(base.maxNodes);
            expect(mutated.shareDepth).toBe(base.shareDepth);

            for (const name of OP_NAMES) {
                const w = mutated.weights[name] ?? 0;

                expect(Number.isInteger(w)).toBe(true);
                expect(w).toBeGreaterThanOrEqual(0);
                expect(w).toBeLessThanOrEqual(MAX_WEIGHT);
            }
        }
    });
});
