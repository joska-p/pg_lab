import { RandomArtError } from '@repo/randomart-core/errors';
import { MAX_WEIGHT, createGrammar, weightOf } from '@repo/randomart-core/grammar';
import type { Grammar } from '@repo/randomart-core/grammar';
import { OP_NAMES } from '@repo/randomart-core/ops';
import type { OpName } from '@repo/randomart-core/ops';
import type { Rng } from '@repo/randomart-core/rng';

import type { GrammarScoreSummary } from './scoring.ts';

export const ARCHIVE_GRID_SIZE = 5;

const MAX_GRADIENT_DESCRIPTOR = 0.25;
const MUTATION_STEPS = [-4, -2, -1, 1, 2, 4] as const;
const MAX_MUTATION_ATTEMPTS = 100;

export interface ArchiveElite {
    readonly colorBin: number;
    readonly gradientBin: number;
    readonly grammar: Grammar;
    readonly summary: GrammarScoreSummary;
}

function toBin(value: number, max: number): number {
    if (!Number.isFinite(value) || value <= 0) {
        return 0;
    }

    const bin = Math.floor((value / max) * ARCHIVE_GRID_SIZE);

    return Math.min(ARCHIVE_GRID_SIZE - 1, Math.max(0, bin));
}

function cellKey(colorBin: number, gradientBin: number): string {
    return `${colorBin},${gradientBin}`;
}

/** 5x5 MAP-Elites archive indexed by (S_color, gBar). */
export class MapElitesArchive {
    readonly #cells = new Map<string, ArchiveElite>();

    tryInsert(grammar: Grammar, summary: GrammarScoreSummary): boolean {
        if (summary.score <= 0) {
            return false;
        }

        const colorBin = toBin(summary.meanColorRichness, 1);
        const gradientBin = toBin(summary.meanGradient, MAX_GRADIENT_DESCRIPTOR);
        const key = cellKey(colorBin, gradientBin);
        const existing = this.#cells.get(key);

        if (existing !== undefined && summary.score <= existing.summary.score) {
            return false;
        }

        this.#cells.set(key, {
            colorBin,
            gradientBin,
            grammar,
            summary,
        });

        return true;
    }

    coveredCount(): number {
        return this.#cells.size;
    }

    elites(): readonly ArchiveElite[] {
        return [...this.#cells.values()].toSorted((a, b) => b.summary.score - a.summary.score);
    }

    pickRandomElite(rng: Rng): ArchiveElite | undefined {
        const list = [...this.#cells.values()];

        if (list.length === 0) {
            return undefined;
        }

        return rng.pick(list);
    }
}

/**
 * Apply 1-3 local integer weight mutations in [0, MAX_WEIGHT], preserving structural parameters and
 * feasibility via `createGrammar`.
 */
export function mutateGrammarWeights(grammar: Grammar, rng: Rng): Grammar {
    for (let attempt = 0; attempt < MAX_MUTATION_ATTEMPTS; attempt++) {
        const weights: Partial<Record<OpName, number>> = {};

        for (const name of OP_NAMES) {
            weights[name] = weightOf(grammar, name);
        }

        const mutationCount = 1 + rng.int(3);

        for (let m = 0; m < mutationCount; m++) {
            const target = rng.pick(OP_NAMES);
            const current = weights[target] ?? 0;
            const delta = rng.pick(MUTATION_STEPS);
            const next = Math.min(MAX_WEIGHT, Math.max(0, current + delta));

            weights[target] = next;
        }

        try {
            return createGrammar({
                weights,
                minDepth: grammar.minDepth,
                maxDepth: grammar.maxDepth,
                maxNodes: grammar.maxNodes,
                shareDepth: grammar.shareDepth,
            });
        } catch (error) {
            if (error instanceof RandomArtError) {
                continue;
            }

            throw error;
        }
    }

    return grammar;
}
