import { InfeasibleGrammarError } from '@repo/randomart-core/errors';
import { MAX_WEIGHT, createGrammar, weightOf } from '@repo/randomart-core/grammar';
import type { Grammar } from '@repo/randomart-core/grammar';
import { OP_NAMES } from '@repo/randomart-core/ops';
import type { OpName } from '@repo/randomart-core/ops';
import type { Rng } from '@repo/randomart-core/rng';

import type { GrammarScoreSummary } from './scoring.ts';

export const ARCHIVE_GRID_SIZE = 5;
// Calibrated to the empirical 64x64 sample (S_color 0.27-0.56, g_bar 0.005-0.025).
export const COLOR_DESCRIPTOR_RANGE = { min: 0.25, max: 0.55 } as const;
export const GRADIENT_DESCRIPTOR_RANGE = { min: 0, max: 0.03 } as const;

const MUTATION_STEPS = [-4, -2, -1, 1, 2, 4] as const;
const MAX_MUTATION_ATTEMPTS = 100;

export interface DescriptorRange {
    readonly min: number;
    readonly max: number;
}

export interface GridSchema {
    readonly size: number;
    readonly colorAxis: 'meanColorRichness';
    readonly colorRange: DescriptorRange;
    readonly colorBins: readonly DescriptorRange[];
    readonly gradientAxis: 'meanGradient';
    readonly gradientRange: DescriptorRange;
    readonly gradientBins: readonly DescriptorRange[];
}

export interface CandidateLineage {
    readonly source: 'init' | 'mutation' | 'preset' | 'ref';
    readonly parentId?: string;
    readonly step?: number;
}

export interface ArchiveElite {
    readonly id: string;
    readonly lineage: CandidateLineage;
    readonly colorBin: number;
    readonly gradientBin: number;
    readonly grammar: Grammar;
    readonly summary: GrammarScoreSummary;
}

export function buildBinRanges(
    range: DescriptorRange,
    size = ARCHIVE_GRID_SIZE,
): DescriptorRange[] {
    const step = (range.max - range.min) / size;
    const bins: DescriptorRange[] = [];

    for (let i = 0; i < size; i++) {
        bins.push({
            min: range.min + i * step,
            max: range.min + (i + 1) * step,
        });
    }

    return bins;
}

export function buildGridSchema(): GridSchema {
    return {
        size: ARCHIVE_GRID_SIZE,
        colorAxis: 'meanColorRichness',
        colorRange: COLOR_DESCRIPTOR_RANGE,
        colorBins: buildBinRanges(COLOR_DESCRIPTOR_RANGE),
        gradientAxis: 'meanGradient',
        gradientRange: GRADIENT_DESCRIPTOR_RANGE,
        gradientBins: buildBinRanges(GRADIENT_DESCRIPTOR_RANGE),
    };
}

function toBin(value: number, range: DescriptorRange): number {
    if (!Number.isFinite(value) || value <= range.min) {
        return 0;
    }

    const normalized = (value - range.min) / (range.max - range.min);
    const bin = Math.floor(normalized * ARCHIVE_GRID_SIZE);

    return Math.min(ARCHIVE_GRID_SIZE - 1, Math.max(0, bin));
}

/** 5x5 MAP-Elites archive indexed by (S_color, gBar). */
export class MapElitesArchive {
    readonly #rows = new Map<number, Map<number, ArchiveElite>>();

    tryInsert(
        id: string,
        grammar: Grammar,
        summary: GrammarScoreSummary,
        lineage: CandidateLineage,
    ): boolean {
        if (summary.score <= 0) {
            return false;
        }

        const colorBin = toBin(summary.meanColorRichness, COLOR_DESCRIPTOR_RANGE);
        const gradientBin = toBin(summary.meanGradient, GRADIENT_DESCRIPTOR_RANGE);
        const row = this.#rows.get(colorBin);
        const existing = row?.get(gradientBin);

        if (existing !== undefined && summary.score <= existing.summary.score) {
            return false;
        }

        const elite: ArchiveElite = {
            id,
            lineage,
            colorBin,
            gradientBin,
            grammar,
            summary,
        };

        if (row === undefined) {
            this.#rows.set(colorBin, new Map([[gradientBin, elite]]));
        } else {
            row.set(gradientBin, elite);
        }

        return true;
    }

    coveredCount(): number {
        let count = 0;

        for (const row of this.#rows.values()) {
            count += row.size;
        }

        return count;
    }

    elites(): readonly ArchiveElite[] {
        const list: ArchiveElite[] = [];

        for (const row of this.#rows.values()) {
            list.push(...row.values());
        }

        return list.toSorted((a, b) => b.summary.score - a.summary.score);
    }

    pickRandomElite(rng: Rng): ArchiveElite | undefined {
        const list = this.elites();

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
            const current = weights[target];

            if (current === undefined) {
                throw new Error(`Missing weight for operator ${target}`);
            }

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
            if (error instanceof InfeasibleGrammarError) {
                continue;
            }

            throw error;
        }
    }

    throw new Error(`Failed to draw a feasible mutation after ${MAX_MUTATION_ATTEMPTS} attempts`);
}
