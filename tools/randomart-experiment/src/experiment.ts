import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { ColorSpaceId } from '@repo/randomart-core/colors';
import { GRAMMAR_PRESETS, drawGrammar } from '@repo/randomart-core/grammar';
import type { Grammar } from '@repo/randomart-core/grammar';
import { createRng } from '@repo/randomart-core/rng';
import type { Rng } from '@repo/randomart-core/rng';
import { createSeed } from '@repo/randomart-core/seed';
import type { Seed } from '@repo/randomart-core/seed';

import { ARCHIVE_GRID_SIZE, MapElitesArchive, mutateGrammarWeights } from './mapElites.ts';
import type { ArchiveElite } from './mapElites.ts';
import { buildContactSheet } from './png.ts';
import { renderAndScoreGrammar } from './render.ts';
import { IMAGE_SIZE } from './scoring.ts';
import type { GrammarScoreSummary } from './scoring.ts';
import { SeedWorkerPool } from './workerPool.ts';

const RANDOM_GRAMMAR_COUNT = 100;
const MAP_ELITES_MUTATIONS = 300;
const SEEDS_PER_GRAMMAR = 16;

const MIN_TOP10_MARGIN = 0.15;
const MIN_TOP10_RATIO = 2;
const MIN_IQR = 0.05;
const MIN_COVERED_CELL_COUNT = 10;
const MIN_QUALIFIED_BEATING_CELL_COUNT = 5;
const MIN_PHASE2_NON_DEGENERATE_RATE = 0.8;
const MIN_PHASE2_SEED_DIVERSITY = 0.12;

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
    readonly top10Passed: boolean;
    readonly iqrPassed: boolean;
    readonly passed: boolean;
}

export interface Phase2Metrics {
    readonly coveredCellCount: number;
    readonly totalCellCount: number;
    readonly defaultPresetScore: number;
    readonly bestInitialRandomScore: number;
    readonly qualifiedBeatingCellCount: number;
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
        throw new Error('Cannot compute a quantile of an empty score list');
    }

    const pos = q * (sortedAsc.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    const loVal = sortedAsc[lo];
    const hiVal = sortedAsc[hi];

    if (loVal === undefined || hiVal === undefined) {
        throw new Error(`Quantile index out of range: ${lo}, ${hi}`);
    }

    return loVal + (hiVal - loVal) * (pos - lo);
}

function computeSeparability(rankedDesc: readonly RankedGrammar[]): SeparabilityMetrics {
    if (rankedDesc.length === 0) {
        throw new Error('Cannot compute separability without ranked grammars');
    }

    const scoresAsc = rankedDesc.map((r) => r.summary.score).toSorted((a, b) => a - b);
    const count = scoresAsc.length;
    const min = scoresAsc[0];
    const max = scoresAsc[count - 1];

    if (min === undefined || max === undefined) {
        throw new Error('Cannot compute min/max of an empty score list');
    }

    const p25 = quantile(scoresAsc, 0.25);
    const median = quantile(scoresAsc, 0.5);
    const p75 = quantile(scoresAsc, 0.75);
    const iqr = p75 - p25;

    const topCount = Math.max(1, Math.floor(count * 0.1));
    let topSum = 0;

    for (const item of rankedDesc.slice(0, topCount)) {
        topSum += item.summary.score;
    }

    const top10Mean = topSum / topCount;
    const top10MinusMedian = top10Mean - median;
    const top10ToMedianRatio = median > 0 ? top10Mean / median : Number.POSITIVE_INFINITY;
    const top10Passed =
        top10MinusMedian >= MIN_TOP10_MARGIN || top10ToMedianRatio >= MIN_TOP10_RATIO;
    const iqrPassed = iqr > MIN_IQR;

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
        top10Passed,
        iqrPassed,
        passed: top10Passed && iqrPassed,
    };
}

function renderContactSheetForGrammars(
    items: readonly { readonly grammar: Grammar; readonly space: ColorSpaceId }[],
    seeds: readonly Seed[],
): Buffer {
    const rows = items.map((item) => renderAndScoreGrammar(item.grammar, item.space, seeds).tiles);

    return buildContactSheet(rows, IMAGE_SIZE);
}

function formatRatio(ratio: number): string {
    return Number.isFinite(ratio) ? `${ratio.toFixed(2)}x` : 'Inf';
}

function utilityTriggerNote(sepPassed: boolean, phase2Passed: boolean): string {
    if (!sepPassed) {
        return 'Not evaluated — the signal prerequisite is unmet.';
    }

    if (!phase2Passed) {
        return 'Not demonstrated — the non-neural baseline has not yet cleared Phase 2.';
    }

    return 'Not observed — the QD archive already provides a diverse grammar portfolio.';
}

function decisionRecommendation(sepPassed: boolean, phase2Passed: boolean): string {
    if (!sepPassed) {
        return 'No-Go for neural network training: the #92 signal prerequisite is not met — recalibrate #90 scoring parameters before optimizing or training any neural generator.';
    }

    if (!phase2Passed) {
        return 'No-Go for neural network training: separability holds, but the non-neural global-weight baseline did not clear all #89 Phase 2 thresholds and no #92 utility trigger (global-weight plateau or inter-grammar mode collapse) is observed — tune mutation/archive bounds first.';
    }

    return String.raw`Stop at the non-neural MAP-Elites archive for now (No-Go for neural network training): direct QD over global integer weights already discovers diverse, non-degenerate, high-scoring grammars across behavioral cells, and no #92 utility trigger is observed. Revisit a conditioned neural generator ($z \mapsto \theta$) only if continuous latent interpolation or deeper contextual AST structure is later required.`;
}

export function formatMarkdownReport(report: ExperimentReport): string {
    const { phase1, phase2 } = report;
    const sep = phase1.separability;
    const p2 = phase2.metrics;

    const lines: string[] = [
        '# RandomArt Validation Experiment #1 (Separability + MAP-Elites Baseline)',
        '',
        '- **Issue**: `#94` (spec: `#88`, `#89`, `#90`, `#92`, `#93`)',
        '- **Runner**: `pnpm --filter @repo/randomart-experiment run experiment`',
        `- **Duration**: ${(report.durationMs / 1000).toFixed(1)}s`,
        `- **Fixed structure**: \`minDepth=${report.structuralParams.minDepth}\`, \`maxDepth=${report.structuralParams.maxDepth}\`, \`maxNodes=${report.structuralParams.maxNodes}\`, \`shareDepth=${report.structuralParams.shareDepth}\`, \`space=${report.structuralParams.space}\``,
        `- **Global seeds**: init=\`${report.globalSeeds.init}\`, mutation=\`${report.globalSeeds.mutation}\`, M=${report.globalSeeds.evaluationSeeds.length}`,
        '',
        '## Phase 1 — Separability Check (100 random grammars + 5 presets)',
        '',
        '| Metric | Value | Threshold | Status |',
        '| --- | ---: | --- | --- |',
        `| Top-10% mean Score | ${sep.top10Mean.toFixed(4)} | — | — |`,
        `| Global median Score | ${sep.median.toFixed(4)} | — | — |`,
        `| Top-10% − Median | ${sep.top10MinusMedian.toFixed(4)} | ≥ +0.15 (or ≥ 2.0x) | ${sep.top10Passed ? 'PASS' : 'FAIL'} |`,
        `| Top-10% / Median ratio | ${formatRatio(sep.top10ToMedianRatio)} | ≥ 2.00x (or ≥ +0.15) | ${sep.top10Passed ? 'PASS' : 'FAIL'} |`,
        `| IQR (P75 − P25) | ${sep.iqr.toFixed(4)} | > 0.05 | ${sep.iqrPassed ? 'PASS' : 'FAIL'} |`,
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
        `| Covered cells | ${p2.coveredCellCount} / ${p2.totalCellCount} (${((p2.coveredCellCount / p2.totalCellCount) * 100).toFixed(0)}%) | ≥ 10 / 25 (40%) | ${p2.coveredCellCount >= MIN_COVERED_CELL_COUNT ? 'PASS' : 'FAIL'} |`,
        `| Default preset Score | ${p2.defaultPresetScore.toFixed(4)} | — | — |`,
        `| Best initial random Score | ${p2.bestInitialRandomScore.toFixed(4)} | — | — |`,
        `| Qualified elites beating both (ND ≥ 80%, D_seed ≥ 0.12) | ${p2.qualifiedBeatingCellCount} | ≥ 5 | ${p2.qualifiedBeatingCellCount >= MIN_QUALIFIED_BEATING_CELL_COUNT ? 'PASS' : 'FAIL'} |`,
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
        '### Final MAP-Elites Archive Weights',
        '',
        '| Cell (color, grad) | Weights |',
        '| --- | --- |',
    );

    for (const elite of phase2.elites) {
        lines.push(
            `| (${elite.colorBin}, ${elite.gradientBin}) | \`${JSON.stringify(elite.grammar.weights)}\` |`,
        );
    }

    lines.push(
        '',
        '## Follow-up Decision Note (#92 Go / No-Go Criteria)',
        '',
        `- **Signal prerequisite (#90 separability)**: ${sep.passed ? 'MET' : 'NOT MET'} (Top-10% mean ${sep.top10Mean.toFixed(4)} vs median ${sep.median.toFixed(4)}, IQR ${sep.iqr.toFixed(4)}).`,
        `- **Non-neural QD baseline sufficiency (#89 Phase 2)**: ${p2.passed ? 'SUFFICIENT' : 'INSUFFICIENT'} (${p2.coveredCellCount}/25 cells covered, ${p2.qualifiedBeatingCellCount} qualified elites beating both \`default\` and best initial random grammar).`,
        `- **Utility triggers (#92)**: ${utilityTriggerNote(sep.passed, p2.passed)}`,
        `- **Recommendation**: ${decisionRecommendation(sep.passed, p2.passed)}`,
        '',
    );

    return lines.join('\n');
}

async function evaluatePresets(
    pool: SeedWorkerPool,
    seeds: readonly Seed[],
): Promise<RankedGrammar[]> {
    const presetResults: RankedGrammar[] = [];

    for (const preset of GRAMMAR_PRESETS) {
        const summary = await pool.evaluateGrammar(preset.grammar, preset.space, seeds);

        presetResults.push({
            id: preset.id,
            grammar: preset.grammar,
            space: preset.space,
            summary,
        });
    }

    return presetResults;
}

async function evaluateRandomGrammars(
    pool: SeedWorkerPool,
    rng: Rng,
    seeds: readonly Seed[],
): Promise<RankedGrammar[]> {
    const randomResults: RankedGrammar[] = [];

    for (let i = 0; i < RANDOM_GRAMMAR_COUNT; i++) {
        const grammar = drawGrammar(rng, FIXED_PINS);
        const summary = await pool.evaluateGrammar(grammar, FIXED_SPACE, seeds);

        randomResults.push({
            id: `random-${String(i).padStart(3, '0')}`,
            grammar,
            space: FIXED_SPACE,
            summary,
        });
    }

    return randomResults;
}

async function runMapElites(
    pool: SeedWorkerPool,
    initialGrammars: readonly RankedGrammar[],
    seeds: readonly Seed[],
    rng: Rng,
): Promise<MapElitesArchive> {
    const archive = new MapElitesArchive();

    for (const item of initialGrammars) {
        archive.tryInsert(item.grammar, item.summary);
    }

    for (let step = 0; step < MAP_ELITES_MUTATIONS; step++) {
        const parent = archive.pickRandomElite(rng);
        const parentGrammar = parent?.grammar ?? drawGrammar(rng, FIXED_PINS);
        const childGrammar = mutateGrammarWeights(parentGrammar, rng);
        const summary = await pool.evaluateGrammar(childGrammar, FIXED_SPACE, seeds);

        archive.tryInsert(childGrammar, summary);
    }

    return archive;
}

function computePhase2Metrics(
    archive: MapElitesArchive,
    presetResults: readonly RankedGrammar[],
    rankedRandom: readonly RankedGrammar[],
): Phase2Metrics {
    const defaultPreset = presetResults.find((preset) => preset.id === 'default');
    const bestInitialRandom = rankedRandom[0];

    if (defaultPreset === undefined) {
        throw new Error('Missing default preset in preset evaluations');
    }

    if (bestInitialRandom === undefined) {
        throw new Error('Missing initial random grammar evaluations');
    }

    const defaultPresetScore = defaultPreset.summary.score;
    const bestInitialRandomScore = bestInitialRandom.summary.score;
    const elites = archive.elites();
    const qualifiedBeatingCellCount = elites.filter(
        (elite) =>
            elite.summary.score > defaultPresetScore &&
            elite.summary.score > bestInitialRandomScore &&
            elite.summary.nonDegenerateRate >= MIN_PHASE2_NON_DEGENERATE_RATE &&
            elite.summary.seedDiversity >= MIN_PHASE2_SEED_DIVERSITY,
    ).length;
    const coveredCellCount = archive.coveredCount();

    return {
        coveredCellCount,
        totalCellCount: ARCHIVE_GRID_SIZE * ARCHIVE_GRID_SIZE,
        defaultPresetScore,
        bestInitialRandomScore,
        qualifiedBeatingCellCount,
        passed:
            coveredCellCount >= MIN_COVERED_CELL_COUNT &&
            qualifiedBeatingCellCount >= MIN_QUALIFIED_BEATING_CELL_COUNT,
    };
}

async function writeExperimentArtifacts(
    outputDir: string,
    report: ExperimentReport,
    seeds: readonly Seed[],
): Promise<void> {
    const { phase1, phase2 } = report;
    const eliteItems = phase2.elites.map((elite) => ({
        grammar: elite.grammar,
        space: FIXED_SPACE,
    }));

    await Promise.all([
        writeFile(
            join(outputDir, 'phase1-top5.png'),
            renderContactSheetForGrammars(phase1.top5, seeds),
        ),
        writeFile(
            join(outputDir, 'phase1-median5.png'),
            renderContactSheetForGrammars(phase1.median5, seeds),
        ),
        writeFile(
            join(outputDir, 'phase1-bottom5.png'),
            renderContactSheetForGrammars(phase1.bottom5, seeds),
        ),
        writeFile(
            join(outputDir, 'phase2-elites.png'),
            renderContactSheetForGrammars(eliteItems, seeds),
        ),
        writeFile(join(outputDir, 'report.json'), JSON.stringify(report, null, 2)),
        writeFile(join(outputDir, 'report.md'), formatMarkdownReport(report)),
    ]);
}

export async function runExperiment(outputDir: string): Promise<ExperimentReport> {
    const startMs = Date.now();
    const evalSeeds = createEvaluationSeeds(SEEDS_PER_GRAMMAR);
    const initRng = createRng(GLOBAL_INIT_SEED);
    const mutationRng = createRng(GLOBAL_MUTATION_SEED);
    const pool = new SeedWorkerPool();

    await mkdir(outputDir, { recursive: true });

    try {
        const presetResults = await evaluatePresets(pool, evalSeeds);
        const randomResults = await evaluateRandomGrammars(pool, initRng, evalSeeds);
        const rankedRandom = [...randomResults].toSorted(
            (a, b) => b.summary.score - a.summary.score,
        );
        const separability = computeSeparability(rankedRandom);
        const medianStart = Math.max(0, Math.floor(rankedRandom.length / 2) - 2);
        const archive = await runMapElites(pool, randomResults, evalSeeds, mutationRng);
        const metrics = computePhase2Metrics(archive, presetResults, rankedRandom);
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
                top5: rankedRandom.slice(0, 5),
                median5: rankedRandom.slice(medianStart, medianStart + 5),
                bottom5: rankedRandom.slice(-5),
                allRandom: rankedRandom,
            },
            phase2: {
                metrics,
                elites: archive.elites(),
            },
        };

        await writeExperimentArtifacts(outputDir, report, evalSeeds);

        return report;
    } finally {
        await pool.close();
    }
}
