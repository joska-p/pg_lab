import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { ColorSpaceId } from '@repo/randomart-core/colors';
import { GRAMMAR_PRESETS, drawGrammar } from '@repo/randomart-core/grammar';
import type { Grammar } from '@repo/randomart-core/grammar';
import { createRng } from '@repo/randomart-core/rng';
import type { Rng } from '@repo/randomart-core/rng';
import { createSeed } from '@repo/randomart-core/seed';
import type { Seed } from '@repo/randomart-core/seed';

import { buildHtmlReport, toPerSeedReport } from './htmlReport.ts';
import type {
    ExperimentReport,
    GrammarReportEntry,
    PerSeedReport,
    Phase2Metrics,
    ReportArchiveElite,
    SeparabilityMetrics,
} from './htmlReport.ts';
import {
    ARCHIVE_GRID_SIZE,
    MapElitesArchive,
    buildGridSchema,
    mutateGrammarWeights,
} from './mapElites.ts';
import type { CandidateLineage } from './mapElites.ts';
import { encodePngRgb } from './png.ts';
import { RENDER_CONFIG_VERSION } from './render.ts';
import {
    IMAGE_SIZE,
    MAX_CLIPPED_RATIO,
    MIN_LUMINANCE_IQR90,
    MIN_LUMINANCE_STD,
    SCORING_PARAMS,
    SCORING_VERSION,
    THUMBNAIL_SIZE,
} from './scoring.ts';
import type { GrammarScoreSummary } from './scoring.ts';
import {
    allocateRunDirectory,
    canonicalCandidateFingerprint,
    loadReferenceGrammars,
    resetOrEnsureNewLineage,
    saveLineageCheckpoint,
} from './storage.ts';
import type {
    CandidateRecord,
    ExternalReferenceGrammar,
    LineageManifest,
    LineageStateSnapshot,
    RawEvalRecord,
} from './storage.ts';
import { SeedWorkerPool } from './workerPool.ts';
import type { EvaluatedSeedResult } from './workerPool.ts';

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

export interface RunExperimentOptions {
    readonly rootDir: string;
    readonly slug?: string;
    readonly lineageId?: string;
    readonly refsPath?: string;
}

export interface RunExperimentResult {
    readonly runId: string;
    readonly runDir: string;
    readonly lineageDir: string;
    readonly report: ExperimentReport;
}

interface EvaluatedEntryInternal extends GrammarReportEntry {
    readonly perSeed: readonly PerSeedReport[];
    readonly rawPerSeed: readonly EvaluatedSeedResult[];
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

function computeSeparability(rankedDesc: readonly GrammarReportEntry[]): SeparabilityMetrics {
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

function formatRatio(ratio: number): string {
    return Number.isFinite(ratio) ? `${ratio.toFixed(2)}x` : 'Inf';
}

function utilityTriggerNote(sepPassed: boolean, phase2Passed: boolean): string {
    if (!sepPassed) {
        return 'Not evaluated — signal prerequisite is not met.';
    }

    if (!phase2Passed) {
        return 'Not demonstrated — non-neural QD baseline has not yet passed Phase 2.';
    }

    return 'Not observed — QD archive already provides a diverse portfolio of grammars.';
}

function decisionRecommendation(sepPassed: boolean, phase2Passed: boolean): string {
    if (!sepPassed) {
        return 'No-Go for neural generator training: signal prerequisite is not met — recalibrate scoring parameters before optimizing or training a neural generator.';
    }

    if (!phase2Passed) {
        return 'No-Go for neural generator training: separability holds, but the non-neural global-weight baseline has not cleared all Phase 2 thresholds — tune mutation and archive bounds first.';
    }

    return 'Stop at the non-neural MAP-Elites archive (No-Go for neural generator training): direct QD search on global integer weights already discovers diverse, non-degenerate, high-scoring grammars across behavioral cells.';
}

function formatLineageText(lineage: CandidateLineage): string {
    if (
        lineage.source === 'mutation' &&
        lineage.parentId !== undefined &&
        lineage.step !== undefined
    ) {
        return `mutation(${lineage.parentId} @ ${lineage.step})`;
    }

    return lineage.source;
}

export function formatMarkdownReport(report: ExperimentReport): string {
    const { phase1, phase2, thresholds: th } = report;
    const sep = phase1.separability;
    const p2 = phase2.metrics;

    const lines: string[] = [
        `# RandomArt Validation Experiment Report (\`${report.runId}\`)`,
        '',
        `- **Lineage**: \`${report.lineageId}\``,
        `- **Created**: \`${report.createdAt}\``,
        `- **Duration**: ${(report.durationMs / 1000).toFixed(1)}s`,
        `- **Scoring**: \`${report.scoringVersion}\` (render: \`${report.renderConfigVersion}\`)`,
        `- **Structural pins**: \`minDepth=${report.structuralParams.minDepth}\`, \`maxDepth=${report.structuralParams.maxDepth}\`, \`maxNodes=${report.structuralParams.maxNodes}\`, \`shareDepth=${report.structuralParams.shareDepth}\`, \`space=${report.structuralParams.space}\``,
        `- **Global seeds**: init=\`${report.globalSeeds.init}\`, mutation=\`${report.globalSeeds.mutation}\`, rngMode=\`${report.globalSeeds.rngMode}\`, M=${report.globalSeeds.evaluationSeeds.length}`,
        '',
        `## Phase 1 — Separability (${sep.count} random grammars + ${phase1.presets.length} presets${phase1.references.length > 0 ? ` + ${phase1.references.length} refs` : ''})`,
        '',
        '| Metric | Value | Threshold | Status |',
        '| --- | ---: | --- | --- |',
        `| Top 10% mean Score | ${sep.top10Mean.toFixed(4)} | — | — |`,
        `| Global median Score | ${sep.median.toFixed(4)} | — | — |`,
        `| Top 10% − Median | ${sep.top10MinusMedian.toFixed(4)} | ≥ +${th.minTop10Margin.toFixed(2)} (or ≥ ${th.minTop10Ratio.toFixed(1)}x) | ${sep.top10Passed ? 'PASS' : 'FAIL'} |`,
        `| Top 10% / Median ratio | ${formatRatio(sep.top10ToMedianRatio)} | ≥ ${th.minTop10Ratio.toFixed(2)}x (or ≥ +${th.minTop10Margin.toFixed(2)}) | ${sep.top10Passed ? 'PASS' : 'FAIL'} |`,
        `| IQR (P75 − P25) | ${sep.iqr.toFixed(4)} | > ${th.minIqr.toFixed(2)} | ${sep.iqrPassed ? 'PASS' : 'FAIL'} |`,
        `| Score min / max | ${sep.min.toFixed(4)} / ${sep.max.toFixed(4)} | — | — |`,
        '',
        `**Phase 1 overall**: **${sep.passed ? 'PASS' : 'FAIL'}**`,
        '',
        `### Active \`GRAMMAR_PRESETS\` (M = ${report.globalSeeds.evaluationSeeds.length})`,
        '',
        '| Preset | Space | Score(θ) | Q(θ) | S_comp | S_color | S_grad | g_bar | ND% | D_seed |',
        '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ];

    for (const preset of phase1.presets) {
        const s = preset.summary;

        lines.push(
            `| ${preset.id} | ${preset.space} | ${s.score.toFixed(4)} | ${s.meanInterestingness.toFixed(4)} | ${s.meanComp.toFixed(4)} | ${s.meanColorRichness.toFixed(4)} | ${s.meanGradScore.toFixed(4)} | ${s.meanGradient.toFixed(4)} | ${(s.nonDegenerateRate * 100).toFixed(1)}% | ${s.seedDiversity.toFixed(4)} |`,
        );
    }

    if (phase1.references.length > 0) {
        lines.push(
            '',
            '### External Reference Grammars',
            '',
            '| Id | Space | Score(θ) | Q(θ) | S_comp | S_color | S_grad | g_bar | ND% | D_seed |',
            '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
        );

        for (const ref of phase1.references) {
            const s = ref.summary;

            lines.push(
                `| ${ref.id} | ${ref.space} | ${s.score.toFixed(4)} | ${s.meanInterestingness.toFixed(4)} | ${s.meanComp.toFixed(4)} | ${s.meanColorRichness.toFixed(4)} | ${s.meanGradScore.toFixed(4)} | ${s.meanGradient.toFixed(4)} | ${(s.nonDegenerateRate * 100).toFixed(1)}% | ${s.seedDiversity.toFixed(4)} |`,
            );
        }
    }

    lines.push(
        '',
        `## Phase 2 — MAP-Elites Archive (5×5, ${RANDOM_GRAMMAR_COUNT} init + ${MAP_ELITES_MUTATIONS} mutations)`,
        '',
        '| Metric | Value | Threshold | Status |',
        '| --- | ---: | --- | --- |',
        `| Covered cells | ${p2.coveredCellCount} / ${p2.totalCellCount} (${((p2.coveredCellCount / p2.totalCellCount) * 100).toFixed(0)}%) | ≥ ${th.minCoveredCellCount} / ${p2.totalCellCount} (${((th.minCoveredCellCount / p2.totalCellCount) * 100).toFixed(0)}%) | ${p2.coveredCellCount >= th.minCoveredCellCount ? 'PASS' : 'FAIL'} |`,
        `| \`default\` preset Score | ${p2.defaultPresetScore.toFixed(4)} | — | — |`,
        `| Best initial random Score | ${p2.bestInitialRandomScore.toFixed(4)} | — | — |`,
        `| Qualified elites (ND ≥ ${(th.minNonDegenerateRate * 100).toFixed(0)}%, D_seed ≥ ${th.minSeedDiversity.toFixed(2)}) | ${p2.qualifiedCount} | — | — |`,
        `| Qualified elites beating both baselines | ${p2.qualifiedBeatingCellCount} | ≥ ${th.minQualifiedBeatingCellCount} | ${p2.qualifiedBeatingCellCount >= th.minQualifiedBeatingCellCount ? 'PASS' : 'FAIL'} |`,
        '',
        `**Phase 2 overall**: **${p2.passed ? 'PASS' : 'FAIL'}**`,
        '',
        '### Final Archive Elites',
        '',
        '| Cell (c, g) | Id | Lineage | Gate | Score(θ) | Q(θ) | S_comp | S_color | S_grad | g_bar | ND% | D_seed |',
        '| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    );

    for (const elite of phase2.elites) {
        const s = elite.summary;
        let gate = '—';

        if (elite.beatsBaselines) {
            gate = 'Q+';
        } else if (elite.isQualified) {
            gate = 'Q';
        }

        lines.push(
            `| (${elite.colorBin}, ${elite.gradientBin}) | ${elite.id} | ${formatLineageText(elite.lineage)} | ${gate} | ${s.score.toFixed(4)} | ${s.meanInterestingness.toFixed(4)} | ${s.meanComp.toFixed(4)} | ${s.meanColorRichness.toFixed(4)} | ${s.meanGradScore.toFixed(4)} | ${s.meanGradient.toFixed(4)} | ${(s.nonDegenerateRate * 100).toFixed(1)}% | ${s.seedDiversity.toFixed(4)} |`,
        );
    }

    lines.push(
        '',
        '## Decision Note (Go / No-Go)',
        '',
        `- **Signal prerequisite (separability)**: ${report.decisionNote.signalPrerequisite} (top 10% mean ${sep.top10Mean.toFixed(4)} vs median ${sep.median.toFixed(4)}, IQR ${sep.iqr.toFixed(4)}).`,
        `- **Non-neural QD baseline sufficiency**: ${report.decisionNote.qdBaselineSufficiency} (${p2.coveredCellCount}/${p2.totalCellCount} cells covered, ${p2.qualifiedBeatingCellCount} qualified elites beating both \`default\` and best initial random).`,
        `- **Utility triggers**: ${report.decisionNote.utilityTriggers}`,
        `- **Recommendation**: ${report.decisionNote.recommendation}`,
        '',
    );

    return lines.join('\n');
}

function toRawEvalRecords(
    candidateId: string,
    perSeed: readonly EvaluatedSeedResult[],
): RawEvalRecord[] {
    return perSeed.map((item) => ({
        candidateId,
        seed: item.seed,
        renderConfigVersion: RENDER_CONFIG_VERSION,
        ...(item.score.clippedRatio === undefined ? {} : { clippedRatio: item.score.clippedRatio }),
        ...(item.score.luminanceStd === undefined ? {} : { luminanceStd: item.score.luminanceStd }),
        ...(item.score.luminanceRange90 === undefined
            ? {}
            : { luminanceRange90: item.score.luminanceRange90 }),
        failureReasons: item.score.failureReasons,
        ...(item.score.deflateRatio === undefined ? {} : { deflateRatio: item.score.deflateRatio }),
        sColor: item.score.sColor,
        gBar: item.score.gBar,
        thumbnail8x8Base64: Buffer.from(item.thumbnailBytes).toString('base64'),
    }));
}

async function evaluatePresets(
    pool: SeedWorkerPool,
    seeds: readonly Seed[],
): Promise<EvaluatedEntryInternal[]> {
    const presetResults: EvaluatedEntryInternal[] = [];

    for (const preset of GRAMMAR_PRESETS) {
        const result = await pool.evaluateGrammar(preset.grammar, preset.space, seeds);

        presetResults.push({
            id: preset.id,
            label: preset.label,
            description: preset.description,
            fingerprint: canonicalCandidateFingerprint(preset.grammar, preset.space),
            lineage: { source: 'preset' },
            grammar: preset.grammar,
            space: preset.space,
            summary: result.summary,
            perSeed: result.perSeed.map((r) => toPerSeedReport(r.seed, r.score)),
            rawPerSeed: result.perSeed,
        });
    }

    return presetResults;
}

async function evaluateReferences(
    pool: SeedWorkerPool,
    references: readonly ExternalReferenceGrammar[],
    seeds: readonly Seed[],
): Promise<EvaluatedEntryInternal[]> {
    const results: EvaluatedEntryInternal[] = [];

    for (const ref of references) {
        const result = await pool.evaluateGrammar(ref.grammar, ref.space, seeds);

        results.push({
            id: ref.id,
            label: ref.label,
            ...(ref.description === undefined ? {} : { description: ref.description }),
            fingerprint: canonicalCandidateFingerprint(ref.grammar, ref.space),
            lineage: { source: 'ref' },
            grammar: ref.grammar,
            space: ref.space,
            summary: result.summary,
            perSeed: result.perSeed.map((r) => toPerSeedReport(r.seed, r.score)),
            rawPerSeed: result.perSeed,
        });
    }

    return results;
}

async function evaluateRandomGrammars(
    pool: SeedWorkerPool,
    rng: Rng,
    seeds: readonly Seed[],
): Promise<EvaluatedEntryInternal[]> {
    const randomResults: EvaluatedEntryInternal[] = [];

    for (let i = 0; i < RANDOM_GRAMMAR_COUNT; i++) {
        const grammar = drawGrammar(rng, FIXED_PINS);
        const result = await pool.evaluateGrammar(grammar, FIXED_SPACE, seeds);

        randomResults.push({
            id: `random-${String(i).padStart(3, '0')}`,
            fingerprint: canonicalCandidateFingerprint(grammar, FIXED_SPACE),
            lineage: { source: 'init' },
            grammar,
            space: FIXED_SPACE,
            summary: result.summary,
            perSeed: result.perSeed.map((r) => toPerSeedReport(r.seed, r.score)),
            rawPerSeed: result.perSeed,
        });
    }

    return randomResults;
}

interface MapElitesOutcome {
    readonly archive: MapElitesArchive;
    readonly mutations: readonly EvaluatedEntryInternal[];
    readonly detailsById: ReadonlyMap<string, EvaluatedEntryInternal>;
}

async function runMapElites(
    pool: SeedWorkerPool,
    initialGrammars: readonly EvaluatedEntryInternal[],
    seeds: readonly Seed[],
    rng: Rng,
): Promise<MapElitesOutcome> {
    const archive = new MapElitesArchive();
    const mutations: EvaluatedEntryInternal[] = [];
    const detailsById = new Map<string, EvaluatedEntryInternal>();

    for (const item of initialGrammars) {
        detailsById.set(item.id, item);
        archive.tryInsert(item.id, item.grammar, item.summary, item.lineage);
    }

    for (let step = 1; step <= MAP_ELITES_MUTATIONS; step++) {
        const parent = archive.pickRandomElite(rng);
        const parentGrammar = parent?.grammar ?? drawGrammar(rng, FIXED_PINS);
        const childGrammar = mutateGrammarWeights(parentGrammar, rng);
        const result = await pool.evaluateGrammar(childGrammar, FIXED_SPACE, seeds);
        const id = `mut-${String(step).padStart(3, '0')}`;
        const lineage: CandidateLineage = {
            source: 'mutation',
            ...(parent === undefined ? {} : { parentId: parent.id }),
            step,
        };
        const entry: EvaluatedEntryInternal = {
            id,
            fingerprint: canonicalCandidateFingerprint(childGrammar, FIXED_SPACE),
            lineage,
            grammar: childGrammar,
            space: FIXED_SPACE,
            summary: result.summary,
            perSeed: result.perSeed.map((r) => toPerSeedReport(r.seed, r.score)),
            rawPerSeed: result.perSeed,
        };

        mutations.push(entry);
        detailsById.set(id, entry);
        archive.tryInsert(id, childGrammar, result.summary, lineage);
    }

    return { archive, mutations, detailsById };
}

function stripRaw(entry: EvaluatedEntryInternal): GrammarReportEntry {
    return {
        id: entry.id,
        ...(entry.label === undefined ? {} : { label: entry.label }),
        ...(entry.description === undefined ? {} : { description: entry.description }),
        fingerprint: entry.fingerprint,
        lineage: entry.lineage,
        grammar: entry.grammar,
        space: entry.space,
        summary: entry.summary,
        perSeed: entry.perSeed,
    };
}

function stripRawLight(entry: EvaluatedEntryInternal): GrammarReportEntry {
    return {
        id: entry.id,
        fingerprint: entry.fingerprint,
        lineage: entry.lineage,
        grammar: entry.grammar,
        space: entry.space,
        summary: entry.summary,
    };
}

function buildArchiveElitesForReport(
    archive: MapElitesArchive,
    detailsById: ReadonlyMap<string, EvaluatedEntryInternal>,
    defaultPresetScore: number,
    bestInitialRandomScore: number,
): { readonly elites: ReportArchiveElite[]; readonly metrics: Phase2Metrics } {
    const rawElites = archive.elites();
    let qualifiedCount = 0;
    let qualifiedBeatingCellCount = 0;

    const elites: ReportArchiveElite[] = rawElites.map((elite) => {
        const detail = detailsById.get(elite.id);

        if (detail === undefined) {
            throw new Error(`Missing evaluation details for archive elite ${elite.id}`);
        }

        const isQualified =
            elite.summary.nonDegenerateRate >= MIN_PHASE2_NON_DEGENERATE_RATE &&
            elite.summary.seedDiversity >= MIN_PHASE2_SEED_DIVERSITY;
        const beatsBaselines =
            isQualified &&
            elite.summary.score > defaultPresetScore &&
            elite.summary.score > bestInitialRandomScore;

        if (isQualified) {
            qualifiedCount++;
        }

        if (beatsBaselines) {
            qualifiedBeatingCellCount++;
        }

        return {
            ...elite,
            space: detail.space,
            fingerprint: detail.fingerprint,
            isQualified,
            beatsBaselines,
            perSeed: detail.perSeed,
        };
    });

    const coveredCellCount = archive.coveredCount();
    const metrics: Phase2Metrics = {
        coveredCellCount,
        totalCellCount: ARCHIVE_GRID_SIZE * ARCHIVE_GRID_SIZE,
        defaultPresetScore,
        bestInitialRandomScore,
        qualifiedCount,
        qualifiedBeatingCellCount,
        passed:
            coveredCellCount >= MIN_COVERED_CELL_COUNT &&
            qualifiedBeatingCellCount >= MIN_QUALIFIED_BEATING_CELL_COUNT,
    };

    return { elites, metrics };
}

async function renderReportTiles(
    pool: SeedWorkerPool,
    report: ExperimentReport,
    seeds: readonly Seed[],
): Promise<Map<string, string>> {
    const uniqueEntries = new Map<
        string,
        { readonly grammar: Grammar; readonly space: ColorSpaceId }
    >();

    const register = (fingerprint: string, grammar: Grammar, space: ColorSpaceId): void => {
        if (!uniqueEntries.has(fingerprint)) {
            uniqueEntries.set(fingerprint, { grammar, space });
        }
    };

    for (const item of [
        ...report.phase1.presets,
        ...report.phase1.references,
        ...report.phase1.top5,
        ...report.phase1.median5,
        ...report.phase1.bottom5,
    ]) {
        register(item.fingerprint, item.grammar, item.space);
    }

    for (const elite of report.phase2.elites) {
        register(elite.fingerprint, elite.grammar, elite.space);
    }

    const tileDataUris = new Map<string, string>();

    for (const [fingerprint, item] of uniqueEntries.entries()) {
        const rendered = await pool.renderGrammarTiles(item.grammar, item.space, seeds);

        for (const seedResult of rendered) {
            if (seedResult.rgbBytes === undefined) {
                throw new Error(`Missing RGB bytes for ${fingerprint}::${seedResult.seed}`);
            }

            const png = encodePngRgb(IMAGE_SIZE, IMAGE_SIZE, seedResult.rgbBytes);

            tileDataUris.set(
                `${fingerprint}::${seedResult.seed}`,
                `data:image/png;base64,${png.toString('base64')}`,
            );
        }
    }

    return tileDataUris;
}

function recordCandidate(
    seenFingerprints: Map<string, string>,
    candidates: CandidateRecord[],
    evals: RawEvalRecord[],
    entry: EvaluatedEntryInternal,
    origin: CandidateRecord['origin'],
    createdAt: string,
): void {
    if (seenFingerprints.has(entry.fingerprint)) {
        return;
    }

    seenFingerprints.set(entry.fingerprint, entry.id);
    candidates.push({
        id: entry.id,
        fingerprint: entry.fingerprint,
        grammar: entry.grammar,
        space: entry.space,
        origin,
        ...(entry.lineage.parentId === undefined ? {} : { parentId: entry.lineage.parentId }),
        ...(entry.lineage.step === undefined ? {} : { step: entry.lineage.step }),
        createdAt,
    });
    evals.push(...toRawEvalRecords(entry.id, entry.rawPerSeed));
}

export async function runExperiment(options: RunExperimentOptions): Promise<RunExperimentResult> {
    const startMs = Date.now();
    const now = new Date(startMs);
    const createdAt = now.toISOString();
    const slug = options.slug ?? 'exp1-baseline';
    const lineageId = options.lineageId ?? 'exp1-baseline';
    const references =
        options.refsPath === undefined ? [] : await loadReferenceGrammars(options.refsPath);

    const lineageDir = await resetOrEnsureNewLineage(options.rootDir, lineageId);
    const { runId, runDir } = await allocateRunDirectory(options.rootDir, slug, now);

    const evalSeeds = createEvaluationSeeds(SEEDS_PER_GRAMMAR);
    const initRng = createRng(GLOBAL_INIT_SEED);
    const mutationRng = createRng(GLOBAL_MUTATION_SEED);
    const gridSchema = buildGridSchema();
    const pool = new SeedWorkerPool();

    try {
        const presetResults = await evaluatePresets(pool, evalSeeds);
        const referenceResults = await evaluateReferences(pool, references, evalSeeds);
        const randomResults = await evaluateRandomGrammars(pool, initRng, evalSeeds);
        const rankedRandom = [...randomResults].toSorted(
            (a, b) => b.summary.score - a.summary.score,
        );
        const separability = computeSeparability(rankedRandom);
        const medianStart = Math.max(0, Math.floor(rankedRandom.length / 2) - 2);
        const { archive, mutations, detailsById } = await runMapElites(
            pool,
            randomResults,
            evalSeeds,
            mutationRng,
        );

        const defaultPreset = presetResults.find((preset) => preset.id === 'default');
        const bestInitialRandom = rankedRandom[0];

        if (defaultPreset === undefined) {
            throw new Error('Missing default preset in preset evaluations');
        }

        if (bestInitialRandom === undefined) {
            throw new Error('Missing initial random grammar evaluations');
        }

        const { elites, metrics } = buildArchiveElitesForReport(
            archive,
            detailsById,
            defaultPreset.summary.score,
            bestInitialRandom.summary.score,
        );

        const report: ExperimentReport = {
            schemaVersion: 2,
            runId,
            lineageId,
            createdAt,
            scoringVersion: SCORING_VERSION,
            scoringParams: SCORING_PARAMS,
            renderConfigVersion: RENDER_CONFIG_VERSION,
            globalSeeds: {
                init: GLOBAL_INIT_SEED,
                mutation: GLOBAL_MUTATION_SEED,
                rngMode: 'sequential-exp1',
                evaluationSeeds: evalSeeds,
            },
            structuralParams: { ...FIXED_PINS, space: FIXED_SPACE },
            thresholds: {
                minTop10Margin: MIN_TOP10_MARGIN,
                minTop10Ratio: MIN_TOP10_RATIO,
                minIqr: MIN_IQR,
                minCoveredCellCount: MIN_COVERED_CELL_COUNT,
                minQualifiedBeatingCellCount: MIN_QUALIFIED_BEATING_CELL_COUNT,
                minNonDegenerateRate: MIN_PHASE2_NON_DEGENERATE_RATE,
                minSeedDiversity: MIN_PHASE2_SEED_DIVERSITY,
                minLuminanceStd: MIN_LUMINANCE_STD,
                minLuminanceIqr90: MIN_LUMINANCE_IQR90,
                maxClippedRatio: MAX_CLIPPED_RATIO,
            },
            durationMs: Date.now() - startMs,
            phase1: {
                separability,
                presets: presetResults.map((item) => stripRaw(item)),
                references: referenceResults.map((item) => stripRaw(item)),
                top5: rankedRandom.slice(0, 5).map((item) => stripRaw(item)),
                median5: rankedRandom
                    .slice(medianStart, medianStart + 5)
                    .map((item) => stripRaw(item)),
                bottom5: rankedRandom.slice(-5).map((item) => stripRaw(item)),
                allRandom: rankedRandom.map((item) => stripRawLight(item)),
            },
            phase2: {
                gridSchema,
                metrics,
                elites,
            },
            decisionNote: {
                signalPrerequisite: separability.passed ? 'MET' : 'NOT MET',
                qdBaselineSufficiency: metrics.passed ? 'SUFFICIENT' : 'INSUFFICIENT',
                utilityTriggers: utilityTriggerNote(separability.passed, metrics.passed),
                recommendation: decisionRecommendation(separability.passed, metrics.passed),
            },
        };

        // Render PNG data URIs for every displayed row/elite (no duplicate base64 inside report.json).
        const tileDataUris = await renderReportTiles(pool, report, evalSeeds);
        const finalReport: ExperimentReport = {
            ...report,
            durationMs: Date.now() - startMs,
        };

        const seenFingerprints = new Map<string, string>();
        const candidates: CandidateRecord[] = [];
        const evals: RawEvalRecord[] = [];

        for (const item of presetResults) {
            recordCandidate(seenFingerprints, candidates, evals, item, 'preset', createdAt);
        }

        for (const item of referenceResults) {
            recordCandidate(seenFingerprints, candidates, evals, item, 'imported', createdAt);
        }

        for (const item of randomResults) {
            recordCandidate(seenFingerprints, candidates, evals, item, 'init', createdAt);
        }

        for (const item of mutations) {
            recordCandidate(seenFingerprints, candidates, evals, item, 'mutation', createdAt);
        }

        const presetSummaries: Record<string, GrammarScoreSummary> = {};

        for (const item of presetResults) {
            presetSummaries[item.id] = item.summary;
        }

        const manifest: LineageManifest = {
            id: lineageId,
            createdAt,
            scoringVersion: SCORING_VERSION,
            scoringParams: SCORING_PARAMS,
            renderConfigVersion: RENDER_CONFIG_VERSION,
            renderConfig: {
                imageSize: IMAGE_SIZE,
                thumbnailSize: THUMBNAIL_SIZE,
                phase: 0,
                backend: 'cpu',
            },
            structuralBounds: FIXED_PINS,
            spacePolicy: FIXED_SPACE,
            gridSchema,
            rngMode: 'sequential-exp1',
            initSeed: GLOBAL_INIT_SEED,
            mutationSeed: GLOBAL_MUTATION_SEED,
            evaluationSeeds: evalSeeds,
        };

        const state: LineageStateSnapshot = {
            lineageId,
            lastCommittedStep: MAP_ELITES_MUTATIONS,
            updatedAt: new Date().toISOString(),
            archiveElites: archive.elites(),
            presetSummaries,
            initialRandomIds: randomResults.map((item) => item.id),
        };

        await saveLineageCheckpoint(options.rootDir, manifest, candidates, evals, state);
        await Promise.all([
            writeFile(join(runDir, 'index.html'), buildHtmlReport(finalReport, tileDataUris)),
            writeFile(join(runDir, 'report.json'), `${JSON.stringify(finalReport, null, 2)}\n`),
            writeFile(join(runDir, 'report.md'), formatMarkdownReport(finalReport)),
        ]);

        return {
            runId,
            runDir,
            lineageDir,
            report: finalReport,
        };
    } finally {
        await pool.close();
    }
}
