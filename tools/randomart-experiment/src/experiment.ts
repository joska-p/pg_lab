import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { ColorSpaceId } from '@repo/randomart-core/colors';
import { GRAMMAR_PRESETS, drawGrammar } from '@repo/randomart-core/grammar';
import type { Grammar } from '@repo/randomart-core/grammar';
import { createRng } from '@repo/randomart-core/rng';
import { createSeed } from '@repo/randomart-core/seed';
import type { Seed } from '@repo/randomart-core/seed';

import { ARCHIVE_GRID_SIZE, MapElitesArchive, mutateGrammarWeights } from './mapElites.ts';
import type { ArchiveElite } from './mapElites.ts';
import { buildContactSheet } from './png.ts';
import { evaluateGrammarSync } from './render.ts';
import { IMAGE_SIZE } from './scoring.ts';
import type { GrammarScoreSummary } from './scoring.ts';
import { SeedWorkerPool } from './workerPool.ts';

const RANDOM_GRAMMAR_COUNT = 100;
const MAP_ELITES_MUTATIONS = 300;
const SEEDS_PER_GRAMMAR = 16;

const FIXED_SPACE: ColorSpaceId = 'oklch';
const FIXED_PINS = {
    minDepth: 2,
    maxDepth: 5,
    maxNodes: 25,
    shareDepth: 2,
} as const;

const GLOBAL_INIT_SEED = createSeed('experiment-94-init-v1');
const GLOBAL_MUTATION_SEED = createSeed('experiment-94-map-elites-v1');

export interface RankedGrammar {
    readonly id: string;
    readonly grammar: Grammar;
    readonly space: ColorSpaceId;
    readonly summary: GrammarScoreSummary;
}

export interface SeparabilityMetrics {
    readonly count: number;
    readonly min: number;
    readonly p25: number;
    readonly median: number;
    readonly p75: number;
    readonly iqr: number;
    readonly max: number;
    readonly top10Mean: number;
    readonly top10MinusMedian: number;
    readonly top10ToMedianRatio: number;
    readonly passed: boolean;
}

export interface Phase2Metrics {
    readonly coveredCells: number;
    readonly totalCells: number;
    readonly defaultPresetScore: number;
    readonly bestInitialRandomScore: number;
    readonly qualifiedBeatingCells: number;
    readonly passed: boolean;
}

export interface ExperimentReport {
    readonly globalSeeds: {
        readonly init: string;
        readonly mutation: string;
        readonly evaluationSeeds: readonly string[];
    };
    readonly structuralParams: typeof FIXED_PINS & { readonly space: ColorSpaceId };
    readonly durationMs: number;
    readonly phase1: {
        readonly separability: SeparabilityMetrics;
        readonly presets: readonly RankedGrammar[];
        readonly top5: readonly RankedGrammar[];
        readonly median5: readonly RankedGrammar[];
        readonly bottom5: readonly RankedGrammar[];
        readonly allRandom: readonly RankedGrammar[];
    };
    readonly phase2: {
        readonly metrics: Phase2Metrics;
        readonly elites: readonly ArchiveElite[];
    };
}

function createEvaluationSeeds(count: number): readonly Seed[] {
    const seeds: Seed[] = [];

    for (let i = 0; i < count; i++) {
        seeds.push(createSeed(`seed-${String(i).padStart(2, '0')}`));
    }

    return seeds;
}

function quantile(sortedAsc: readonly number[], q: number): number {
    if (sortedAsc.length === 0) {
        return 0;
    }

    const pos = q * (sortedAsc.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    const loVal = sortedAsc[lo] ?? 0;
    const hiVal = sortedAsc[hi] ?? loVal;

    return loVal + (hiVal - loVal) * (pos - lo);
}

function computeSeparability(rankedDesc: readonly RankedGrammar[]): SeparabilityMetrics {
    const scoresAsc = rankedDesc.map((r) => r.summary.score).toSorted((a, b) => a - b);
    const count = scoresAsc.length;
    const min = scoresAsc[0] ?? 0;
    const max = scoresAsc[count - 1] ?? 0;
    const p25 = quantile(scoresAsc, 0.25);
    const median = quantile(scoresAsc, 0.5);
    const p75 = quantile(scoresAsc, 0.75);
    const iqr = p75 - p25;

    const topCount = Math.max(1, Math.floor(count * 0.1));
    let topSum = 0;

    for (let i = 0; i < topCount; i++) {
        topSum += rankedDesc[i]?.summary.score ?? 0;
    }

    const top10Mean = topSum / topCount;
    const top10MinusMedian = top10Mean - median;
    const top10ToMedianRatio = median > 0 ? top10Mean / median : Number.POSITIVE_INFINITY;

    const passed = (top10MinusMedian >= 0.15 || top10ToMedianRatio >= 2) && iqr > 0.05;

    return {
        count,
        min,
        p25,
        median,
        p75,
        iqr,
        max,
        top10Mean,
        top10MinusMedian,
        top10ToMedianRatio,
        passed,
    };
}

function renderContactSheetForGrammars(
    items: readonly { readonly grammar: Grammar; readonly space: ColorSpaceId }[],
    seeds: readonly Seed[],
): Buffer {
    const rows = items.map((item) => evaluateGrammarSync(item.grammar, item.space, seeds).tiles);

    return buildContactSheet(rows, IMAGE_SIZE);
}

function formatRatio(ratio: number): string {
    return Number.isFinite(ratio) ? `${ratio.toFixed(2)}x` : 'Inf';
}

function decisionRecommendation(sepPassed: boolean, phase2Passed: boolean): string {
    if (sepPassed && phase2Passed) {
        return String.raw`Stop at the non-neural MAP-Elites archive for now (No-Go for neural network training): direct QD over global integer weights already discovers diverse, non-degenerate, high-scoring grammars across behavioral cells. Revisit a conditioned neural generator ($z \mapsto \theta$) only if continuous latent interpolation or deeper contextual AST structure is later required.`;
    }

    if (sepPassed) {
        return 'Separability holds, but the non-neural global-weight baseline did not clear all Phase 2 thresholds — inspect the contact sheets and consider either tuning mutation/archive bounds or graduating to a contextual/neural generator per #92.';
    }

    return 'Separability did not clear Phase 1 thresholds — recalibrate #90 scoring parameters before optimizing or training any neural generator.';
}

export function formatMarkdownReport(report: ExperimentReport): string {
    const { phase1, phase2 } = report;
    const sep = phase1.separability;
    const p2 = phase2.metrics;

    const lines: string[] = [
        '# RandomArt Validation Experiment #1 (Separability + MAP-Elites Baseline)',
        '',
        `- **Duration**: ${(report.durationMs / 1000).toFixed(1)}s`,
        `- **Fixed structure**: \`minDepth=${report.structuralParams.minDepth}\`, \`maxDepth=${report.structuralParams.maxDepth}\`, \`maxNodes=${report.structuralParams.maxNodes}\`, \`shareDepth=${report.structuralParams.shareDepth}\`, \`space=${report.structuralParams.space}\``,
        `- **Global seeds**: init=\`${report.globalSeeds.init}\`, mutation=\`${report.globalSeeds.mutation}\`, M=${report.globalSeeds.evaluationSeeds.length}`,
        '',
        '## Phase 1 — Separability Check (100 random grammars + 5 presets)',
        '',
        `| Metric | Value | Threshold | Status |`,
        `| --- | ---: | --- | --- |`,
        `| Top-10% mean Score | ${sep.top10Mean.toFixed(4)} | — | — |`,
        `| Global median Score | ${sep.median.toFixed(4)} | — | — |`,
        `| Top-10% − Median | ${sep.top10MinusMedian.toFixed(4)} | ≥ +0.15 (or ≥ 2.0x) | ${sep.top10MinusMedian >= 0.15 || sep.top10ToMedianRatio >= 2 ? 'PASS' : 'FAIL'} |`,
        `| Top-10% / Median ratio | ${formatRatio(sep.top10ToMedianRatio)} | ≥ 2.00x (or ≥ +0.15) | ${sep.top10MinusMedian >= 0.15 || sep.top10ToMedianRatio >= 2 ? 'PASS' : 'FAIL'} |`,
        `| IQR (P75 − P25) | ${sep.iqr.toFixed(4)} | > 0.05 | ${sep.iqr > 0.05 ? 'PASS' : 'FAIL'} |`,
        `| Min / Max Score | ${sep.min.toFixed(4)} / ${sep.max.toFixed(4)} | — | — |`,
        '',
        `**Phase 1 Overall**: **${sep.passed ? 'PASS' : 'FAIL'}**`,
        '',
        '### Built-in Presets (M = 16)',
        '',
        '| Preset | Space | Score(θ) | Q(θ) | Non-Degenerate | D_seed | S_color | g_bar |',
        '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    ];

    for (const preset of phase1.presets) {
        const s = preset.summary;

        lines.push(
            `| ${preset.id} | ${preset.space} | ${s.score.toFixed(4)} | ${s.meanInterestingness.toFixed(4)} | ${(s.nonDegenerateRate * 100).toFixed(1)}% | ${s.seedDiversity.toFixed(4)} | ${s.meanColorRichness.toFixed(4)} | ${s.meanGradient.toFixed(4)} |`,
        );
    }

    lines.push(
        '',
        '## Phase 2 — Non-Neural Baseline (5×5 MAP-Elites, 100 init + 300 mutations)',
        '',
        `| Metric | Value | Threshold | Status |`,
        `| --- | ---: | --- | --- |`,
        `| Covered cells | ${p2.coveredCells} / ${p2.totalCells} (${((p2.coveredCells / p2.totalCells) * 100).toFixed(0)}%) | ≥ 10 / 25 (40%) | ${p2.coveredCells >= 10 ? 'PASS' : 'FAIL'} |`,
        `| Default preset Score | ${p2.defaultPresetScore.toFixed(4)} | — | — |`,
        `| Best initial random Score | ${p2.bestInitialRandomScore.toFixed(4)} | — | — |`,
        `| Qualified elites beating both (ND ≥ 80%, D_seed ≥ 0.12) | ${p2.qualifiedBeatingCells} | ≥ 5 | ${p2.qualifiedBeatingCells >= 5 ? 'PASS' : 'FAIL'} |`,
        '',
        `**Phase 2 Overall**: **${p2.passed ? 'PASS' : 'FAIL'}**`,
        '',
        '### Final MAP-Elites Archive Elites',
        '',
        '| Cell (color, grad) | Score(θ) | Q(θ) | Non-Degenerate | D_seed | S_color | g_bar |',
        '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    );

    for (const elite of phase2.elites) {
        const s = elite.summary;

        lines.push(
            `| (${elite.colorBin}, ${elite.gradientBin}) | ${s.score.toFixed(4)} | ${s.meanInterestingness.toFixed(4)} | ${(s.nonDegenerateRate * 100).toFixed(1)}% | ${s.seedDiversity.toFixed(4)} | ${s.meanColorRichness.toFixed(4)} | ${s.meanGradient.toFixed(4)} |`,
        );
    }

    lines.push(
        '',
        '## Follow-up Decision Note (#92 Go / No-Go Criteria)',
        '',
        `- **Signal prerequisite (#90 separability)**: ${sep.passed ? 'MET' : 'NOT MET'} (Top-10% mean ${sep.top10Mean.toFixed(4)} vs median ${sep.median.toFixed(4)}, IQR ${sep.iqr.toFixed(4)}).`,
        `- **Non-neural QD baseline sufficiency (#89 Phase 2)**: ${p2.passed ? 'SUFFICIENT' : 'INSUFFICIENT'} (${p2.coveredCells}/25 cells covered, ${p2.qualifiedBeatingCells} qualified elites beating both \`default\` and best initial random grammar).`,
        `- **Recommendation**: ${decisionRecommendation(sep.passed, p2.passed)}`,
        '',
    );

    return lines.join('\n');
}

export async function runExperiment(outputDir: string): Promise<ExperimentReport> {
    const startMs = Date.now();
    const evalSeeds = createEvaluationSeeds(SEEDS_PER_GRAMMAR);
    const initRng = createRng(GLOBAL_INIT_SEED);
    const mutationRng = createRng(GLOBAL_MUTATION_SEED);
    const pool = new SeedWorkerPool();

    await mkdir(outputDir, { recursive: true });

    try {
        // Phase 1a: Evaluate 5 built-in presets
        const presetResults: RankedGrammar[] = [];

        for (const preset of GRAMMAR_PRESETS) {
            const summary = await pool.evaluateGrammar(preset.grammar, preset.space, evalSeeds);

            presetResults.push({
                id: preset.id,
                grammar: preset.grammar,
                space: preset.space,
                summary,
            });
        }

        // Phase 1b: Draw and evaluate 100 random feasible grammars
        const randomResults: RankedGrammar[] = [];

        for (let i = 0; i < RANDOM_GRAMMAR_COUNT; i++) {
            const grammar = drawGrammar(initRng, FIXED_PINS);
            const summary = await pool.evaluateGrammar(grammar, FIXED_SPACE, evalSeeds);

            randomResults.push({
                id: `random-${String(i).padStart(3, '0')}`,
                grammar,
                space: FIXED_SPACE,
                summary,
            });
        }

        const rankedRandom = [...randomResults].toSorted(
            (a, b) => b.summary.score - a.summary.score,
        );
        const separability = computeSeparability(rankedRandom);

        const top5 = rankedRandom.slice(0, 5);
        const medianStart = Math.max(0, Math.floor(rankedRandom.length / 2) - 2);
        const median5 = rankedRandom.slice(medianStart, medianStart + 5);
        const bottom5 = rankedRandom.slice(-5);

        // Phase 2: 5x5 MAP-Elites seeded with the 100 initial random grammars
        const archive = new MapElitesArchive();

        for (const item of randomResults) {
            archive.tryInsert(item.grammar, item.summary);
        }

        for (let step = 0; step < MAP_ELITES_MUTATIONS; step++) {
            const parent = archive.pickRandomElite(mutationRng);
            const parentGrammar = parent?.grammar ?? drawGrammar(mutationRng, FIXED_PINS);
            const childGrammar = mutateGrammarWeights(parentGrammar, mutationRng);
            const summary = await pool.evaluateGrammar(childGrammar, FIXED_SPACE, evalSeeds);

            archive.tryInsert(childGrammar, summary);
        }

        const defaultPresetScore =
            presetResults.find((p) => p.id === 'default')?.summary.score ?? 0;
        const bestInitialRandomScore = rankedRandom[0]?.summary.score ?? 0;
        const elites = archive.elites();

        const qualifiedBeatingCells = elites.filter(
            (elite) =>
                elite.summary.score > defaultPresetScore &&
                elite.summary.score > bestInitialRandomScore &&
                elite.summary.nonDegenerateRate >= 0.8 &&
                elite.summary.seedDiversity >= 0.12,
        ).length;

        const coveredCells = archive.coveredCount();
        const phase2Passed = coveredCells >= 10 && qualifiedBeatingCells >= 5;

        const report: ExperimentReport = {
            globalSeeds: {
                init: GLOBAL_INIT_SEED,
                mutation: GLOBAL_MUTATION_SEED,
                evaluationSeeds: evalSeeds,
            },
            structuralParams: { ...FIXED_PINS, space: FIXED_SPACE },
            durationMs: Date.now() - startMs,
            phase1: {
                separability,
                presets: presetResults,
                top5,
                median5,
                bottom5,
                allRandom: rankedRandom,
            },
            phase2: {
                metrics: {
                    coveredCells,
                    totalCells: ARCHIVE_GRID_SIZE * ARCHIVE_GRID_SIZE,
                    defaultPresetScore,
                    bestInitialRandomScore,
                    qualifiedBeatingCells,
                    passed: phase2Passed,
                },
                elites,
            },
        };

        // Write contact sheets and reports
        await Promise.all([
            writeFile(
                join(outputDir, 'phase1-top5.png'),
                renderContactSheetForGrammars(top5, evalSeeds),
            ),
            writeFile(
                join(outputDir, 'phase1-median5.png'),
                renderContactSheetForGrammars(median5, evalSeeds),
            ),
            writeFile(
                join(outputDir, 'phase1-bottom5.png'),
                renderContactSheetForGrammars(bottom5, evalSeeds),
            ),
            writeFile(
                join(outputDir, 'phase1-presets.png'),
                renderContactSheetForGrammars(presetResults, evalSeeds),
            ),
            writeFile(
                join(outputDir, 'phase2-elites.png'),
                renderContactSheetForGrammars(
                    elites.map((e) => ({ grammar: e.grammar, space: FIXED_SPACE })),
                    evalSeeds,
                ),
            ),
            writeFile(join(outputDir, 'report.json'), JSON.stringify(report, null, 2)),
            writeFile(join(outputDir, 'report.md'), formatMarkdownReport(report)),
        ]);

        return report;
    } finally {
        await pool.close();
    }
}
