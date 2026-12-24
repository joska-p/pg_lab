import { createHash } from 'node:crypto';

import type { ColorSpaceId } from '@repo/randomart-core/colors';
import { generate } from '@repo/randomart-core/generate';
import { createGrammar } from '@repo/randomart-core/grammar';
import type { Grammar } from '@repo/randomart-core/grammar';
import { OP_NAMES } from '@repo/randomart-core/ops';
import type { OpName } from '@repo/randomart-core/ops';
import { createRng } from '@repo/randomart-core/rng';
import { createSeed } from '@repo/randomart-core/seed';
import type { Seed } from '@repo/randomart-core/seed';
import { serialize } from '@repo/randomart-core/tree';
import type { Expression, ExpressionData } from '@repo/randomart-core/tree';

import type { DegenerateReason, ImageScore } from './scoring.ts';

export const TRIAGE_SCHEMA_VERSION = 1;
export const TRIAGE_SPACE: ColorSpaceId = 'srgb';
export const TRIAGE_SEED_PREFIX = 'triage-srgb-v1';
export const DEFAULT_TRIAGE_POOL_SIZE = 3000;
export const DEFAULT_TRIAGE_SHEET_SIZE = 200;
export const TRIAGE_STRATIFICATION_BINS = 4;
export const TRIAGE_SHEET_ORDER_SEED = 'triage-sheet-order-v1';

export const TRIAGE_STRUCTURAL_PINS = {
    minDepth: 2,
    maxDepth: 5,
    maxNodes: 25,
    shareDepth: 2,
} as const;

export const TRIAGE_RAW_METRICS = [
    'deflateRatio',
    'sColor',
    'gBar',
    'clippedRatio',
    'luminanceStd',
    'luminanceRange90',
] as const;

export type TriageRawMetric = (typeof TRIAGE_RAW_METRICS)[number];

export const TRIAGE_STRATIFICATION_DESCRIPTORS = [
    'deflateRatio',
    'sColor',
    'gBar',
] as const satisfies readonly TriageRawMetric[];

export type StratificationDescriptor = (typeof TRIAGE_STRATIFICATION_DESCRIPTORS)[number];

function createUniformBaselineWeights(): Readonly<Partial<Record<OpName, number>>> {
    const weights: Partial<Record<OpName, number>> = {};

    for (const name of OP_NAMES) {
        weights[name] = 8;
    }

    return weights;
}

/** The neutral expression-first baseline grammar: all 20 operators at equal weight, in sRGB. */
export const TRIAGE_GRAMMAR: Grammar = createGrammar({
    weights: createUniformBaselineWeights(),
    ...TRIAGE_STRUCTURAL_PINS,
});

export interface PoolExpression {
    readonly seed: Seed;
    readonly expression: Expression;
    readonly expressionId: string;
}

export interface CollectExpressionsResult {
    readonly expressions: readonly PoolExpression[];
    readonly attempts: number;
    readonly duplicateCount: number;
}

function expressionFingerprint(expression: Expression): string {
    const canonical = JSON.stringify(serialize(expression));

    return createHash('sha256').update(canonical).digest('hex');
}

function triageSeed(prefix: string, attempt: number): Seed {
    return createSeed(`${prefix}-${String(attempt).padStart(5, '0')}`);
}

/** Generate ASTs from sequential seeds until `targetCount` unique expressions are collected. */
export function collectUniqueExpressions(
    grammar: Grammar,
    targetCount: number,
    options: { readonly seedPrefix?: string; readonly maxAttempts?: number } = {},
): CollectExpressionsResult {
    if (!Number.isInteger(targetCount) || targetCount < 1) {
        throw new RangeError(`targetCount must be a positive integer, got ${targetCount}`);
    }

    const seedPrefix = options.seedPrefix ?? TRIAGE_SEED_PREFIX;
    const maxAttempts = options.maxAttempts ?? targetCount * 5;
    const seenExpressionIds = new Set<string>();
    const expressions: PoolExpression[] = [];
    let attempt = 0;
    let duplicateCount = 0;

    while (expressions.length < targetCount && attempt < maxAttempts) {
        const seed = triageSeed(seedPrefix, attempt);

        attempt++;

        const expression = generate(grammar, seed);
        const expressionId = expressionFingerprint(expression);

        if (seenExpressionIds.has(expressionId)) {
            duplicateCount++;
            continue;
        }

        seenExpressionIds.add(expressionId);
        expressions.push({ seed, expression, expressionId });
    }

    return { expressions, attempts: attempt, duplicateCount };
}

export interface RawImageMetrics {
    readonly deflateRatio?: number;
    readonly sColor: number;
    readonly gBar: number;
    readonly clippedRatio?: number;
    readonly luminanceStd?: number;
    readonly luminanceRange90?: number;
}

export interface RenderedPoolRecord {
    readonly seed: string;
    readonly expressionId: string;
    readonly isNonDegenerate: boolean;
    readonly failureReasons: readonly DegenerateReason[];
    readonly metrics: RawImageMetrics;
    readonly sInt: number;
    readonly thumbnail8x8Base64: string;
}

function toRawImageMetrics(score: ImageScore): RawImageMetrics {
    return {
        ...(score.deflateRatio === undefined ? {} : { deflateRatio: score.deflateRatio }),
        sColor: score.sColor,
        gBar: score.gBar,
        ...(score.clippedRatio === undefined ? {} : { clippedRatio: score.clippedRatio }),
        ...(score.luminanceStd === undefined ? {} : { luminanceStd: score.luminanceStd }),
        ...(score.luminanceRange90 === undefined
            ? {}
            : { luminanceRange90: score.luminanceRange90 }),
    };
}

/** Build a persisted pool record from an evaluated expression and its 8x8 thumbnail bytes. */
export function buildPoolRecord(
    expression: PoolExpression,
    score: ImageScore,
    thumbnailBytes: Uint8Array,
): RenderedPoolRecord {
    return {
        seed: expression.seed,
        expressionId: expression.expressionId,
        isNonDegenerate: score.isNonDegenerate,
        failureReasons: score.failureReasons,
        metrics: toRawImageMetrics(score),
        sInt: score.sInt,
        thumbnail8x8Base64: Buffer.from(thumbnailBytes).toString('base64'),
    };
}

export interface MetricSummary {
    readonly count: number;
    readonly min: number;
    readonly p25: number;
    readonly median: number;
    readonly p75: number;
    readonly max: number;
}

function readNumber(values: readonly number[], index: number): number {
    const value = values[index];

    if (value === undefined) {
        throw new Error(`Value at index ${index} is missing`);
    }

    return value;
}

function quantile(sorted: readonly number[], q: number): number {
    if (sorted.length === 0) {
        throw new Error('Cannot compute a quantile of an empty list');
    }

    const pos = q * (sorted.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    const loVal = readNumber(sorted, lo);
    const hiVal = readNumber(sorted, hi);

    return loVal + (hiVal - loVal) * (pos - lo);
}

/** Summarize a non-empty numeric distribution with quartiles and extremes. */
export function summarizeMetric(values: readonly number[]): MetricSummary {
    if (values.length === 0) {
        throw new Error('Cannot summarize an empty metric list');
    }

    const sorted = [...values].toSorted((a, b) => a - b);

    return {
        count: sorted.length,
        min: readNumber(sorted, 0),
        p25: quantile(sorted, 0.25),
        median: quantile(sorted, 0.5),
        p75: quantile(sorted, 0.75),
        max: readNumber(sorted, sorted.length - 1),
    };
}

function metricValue(record: RenderedPoolRecord, metric: TriageRawMetric): number {
    const value = record.metrics[metric];

    if (value === undefined) {
        throw new Error(
            `Non-degenerate record ${record.expressionId} is missing metric "${metric}"`,
        );
    }

    return value;
}

function compareString(a: string, b: string): number {
    if (a < b) {
        return -1;
    }

    if (a > b) {
        return 1;
    }

    return 0;
}

type DescriptorThresholds = Record<StratificationDescriptor, readonly number[]>;
type StratificationBins = Record<StratificationDescriptor, number>;

function computeThresholds(nonDegenerate: readonly RenderedPoolRecord[]): DescriptorThresholds {
    const thresholds = {
        deflateRatio: [] as number[],
        sColor: [] as number[],
        gBar: [] as number[],
    } satisfies Record<StratificationDescriptor, number[]>;

    for (const descriptor of TRIAGE_STRATIFICATION_DESCRIPTORS) {
        const sortedValues = nonDegenerate
            .map((record) => metricValue(record, descriptor))
            .toSorted((a, b) => a - b);
        const bounds: number[] = [];

        for (let bin = 1; bin < TRIAGE_STRATIFICATION_BINS; bin++) {
            bounds.push(quantile(sortedValues, bin / TRIAGE_STRATIFICATION_BINS));
        }

        thresholds[descriptor] = bounds;
    }

    return thresholds;
}

function binOf(value: number, bounds: readonly number[]): number {
    let bin = 0;

    for (const bound of bounds) {
        if (value > bound) {
            bin++;
        }
    }

    return bin;
}

function binsFor(record: RenderedPoolRecord, thresholds: DescriptorThresholds): StratificationBins {
    return {
        deflateRatio: binOf(metricValue(record, 'deflateRatio'), thresholds.deflateRatio),
        sColor: binOf(metricValue(record, 'sColor'), thresholds.sColor),
        gBar: binOf(metricValue(record, 'gBar'), thresholds.gBar),
    };
}

function stratumKey(bins: StratificationBins): string {
    return `${bins.deflateRatio}-${bins.sColor}-${bins.gBar}`;
}

function buildNormalizedRanks(
    nonDegenerate: readonly RenderedPoolRecord[],
    descriptor: StratificationDescriptor,
): Map<string, number> {
    const sorted = [...nonDegenerate].toSorted(
        (a, b) =>
            metricValue(a, descriptor) - metricValue(b, descriptor) ||
            compareString(a.expressionId, b.expressionId),
    );
    const denominator = Math.max(1, sorted.length - 1);
    const ranks = new Map<string, number>();

    for (const [index, record] of sorted.entries()) {
        ranks.set(record.expressionId, index / denominator);
    }

    return ranks;
}

function buildRankMaps(
    nonDegenerate: readonly RenderedPoolRecord[],
): Record<StratificationDescriptor, ReadonlyMap<string, number>> {
    return {
        deflateRatio: buildNormalizedRanks(nonDegenerate, 'deflateRatio'),
        sColor: buildNormalizedRanks(nonDegenerate, 'sColor'),
        gBar: buildNormalizedRanks(nonDegenerate, 'gBar'),
    };
}

function compositeRank(
    record: RenderedPoolRecord,
    rankMaps: Record<StratificationDescriptor, ReadonlyMap<string, number>>,
): number {
    let total = 0;

    for (const descriptor of TRIAGE_STRATIFICATION_DESCRIPTORS) {
        const rank = rankMaps[descriptor].get(record.expressionId);

        if (rank === undefined) {
            throw new Error(`Missing rank for ${record.expressionId} on ${descriptor}`);
        }

        total += rank;
    }

    return total;
}

function pickEvenly(items: readonly RenderedPoolRecord[], count: number): RenderedPoolRecord[] {
    if (count >= items.length) {
        return [...items];
    }

    if (count === 1) {
        const index = Math.floor((items.length - 1) / 2);
        const item = items[index];

        if (item === undefined) {
            throw new Error('Cannot pick from an empty stratum');
        }

        return [item];
    }

    const picks: RenderedPoolRecord[] = [];

    for (let i = 0; i < count; i++) {
        const index = Math.round((i * (items.length - 1)) / (count - 1));
        const item = items[index];

        if (item === undefined) {
            throw new Error(`Stratum item ${index} is missing`);
        }

        picks.push(item);
    }

    return picks;
}

function shuffleDeterministic<T>(items: readonly T[], seed: Seed): T[] {
    const output = [...items];
    const rng = createRng(seed);

    for (let i = output.length - 1; i > 0; i--) {
        const j = rng.int(i + 1);
        const a = output[i];
        const b = output[j];

        if (a === undefined || b === undefined) {
            throw new Error(`Shuffle indices ${i} and ${j} are out of range`);
        }

        output[i] = b;
        output[j] = a;
    }

    return output;
}

export interface StratumCoverage {
    readonly key: string;
    readonly bins: StratificationBins;
    readonly poolCount: number;
    readonly selectedCount: number;
}

export interface DescriptorMetricCoverage {
    readonly pool: MetricSummary;
    readonly sheet: MetricSummary;
}

export interface TriageDescriptorCoverage {
    readonly metrics: Readonly<Record<TriageRawMetric, DescriptorMetricCoverage>>;
    readonly stratification: {
        readonly descriptors: readonly StratificationDescriptor[];
        readonly binCount: number;
        readonly occupiedStratumCount: number;
        readonly selectedStratumCount: number;
        readonly strata: readonly StratumCoverage[];
    };
}

export interface TriageSelection {
    readonly selected: readonly RenderedPoolRecord[];
    readonly anchorIds: readonly string[];
    readonly descriptorCoverage: TriageDescriptorCoverage;
    readonly scoreDistribution: {
        readonly pool: MetricSummary;
        readonly sheet: MetricSummary;
    };
}

function descriptorCoverageFor(
    metric: TriageRawMetric,
    pool: readonly RenderedPoolRecord[],
    sheet: readonly RenderedPoolRecord[],
): DescriptorMetricCoverage {
    return {
        pool: summarizeMetric(pool.map((record) => metricValue(record, metric))),
        sheet: summarizeMetric(sheet.map((record) => metricValue(record, metric))),
    };
}

/**
 * Select a stratified sheet spanning quartile strata of `(deflateRatio, sColor, gBar)` plus the
 * pool's extrema for each descriptor. Selection is deterministic and independent of current score.
 */
export function selectTriageSheet(
    records: readonly RenderedPoolRecord[],
    targetSize: number,
): TriageSelection {
    if (!Number.isInteger(targetSize) || targetSize < 1) {
        throw new RangeError(`targetSize must be a positive integer, got ${targetSize}`);
    }

    const nonDegenerate = records.filter((record) => record.isNonDegenerate);

    if (nonDegenerate.length === 0) {
        throw new Error('No non-degenerate records are available for a triage sheet');
    }

    const thresholds = computeThresholds(nonDegenerate);
    const ranks = buildRankMaps(nonDegenerate);
    const groups = new Map<string, RenderedPoolRecord[]>();
    const groupBins = new Map<string, StratificationBins>();

    for (const record of nonDegenerate) {
        const bins = binsFor(record, thresholds);
        const key = stratumKey(bins);
        const existing = groups.get(key);

        if (existing === undefined) {
            groups.set(key, [record]);
            groupBins.set(key, bins);
        } else {
            existing.push(record);
        }
    }

    const selectedRecords: RenderedPoolRecord[] = [];
    const anchorIds = new Set<string>();

    if (nonDegenerate.length <= targetSize) {
        selectedRecords.push(...nonDegenerate);
    } else {
        for (const descriptor of TRIAGE_STRATIFICATION_DESCRIPTORS) {
            const ordered = [...nonDegenerate].toSorted(
                (a, b) =>
                    metricValue(a, descriptor) - metricValue(b, descriptor) ||
                    compareString(a.expressionId, b.expressionId),
            );
            const minRecord = ordered[0];
            const maxRecord = ordered.at(-1);

            if (minRecord === undefined || maxRecord === undefined) {
                throw new Error('Cannot pick descriptor extrema from an empty pool');
            }

            anchorIds.add(minRecord.expressionId);
            anchorIds.add(maxRecord.expressionId);
        }

        for (const record of nonDegenerate) {
            if (anchorIds.has(record.expressionId)) {
                selectedRecords.push(record);
            }
        }

        const remainingPool = nonDegenerate.filter((record) => !anchorIds.has(record.expressionId));
        const remainingGroups = new Map<string, RenderedPoolRecord[]>();

        for (const record of remainingPool) {
            const key = stratumKey(binsFor(record, thresholds));
            const existing = remainingGroups.get(key);

            if (existing === undefined) {
                remainingGroups.set(key, [record]);
            } else {
                existing.push(record);
            }
        }

        const groupKeys = [...remainingGroups.keys()].toSorted(compareString);
        const allocations = new Map<string, number>();
        let remainingToAllocate = targetSize - selectedRecords.length;

        while (remainingToAllocate > 0) {
            let progressed = false;

            for (const key of groupKeys) {
                if (remainingToAllocate === 0) {
                    break;
                }

                const items = remainingGroups.get(key);

                if (items === undefined) {
                    throw new Error(`Missing remaining stratum ${key}`);
                }

                const allocated = allocations.get(key) ?? 0;

                if (allocated < items.length) {
                    allocations.set(key, allocated + 1);
                    remainingToAllocate--;
                    progressed = true;
                }
            }

            if (!progressed) {
                throw new Error('Could not allocate the requested triage sheet size');
            }
        }

        for (const key of groupKeys) {
            const allocation = allocations.get(key) ?? 0;
            const items = remainingGroups.get(key);

            if (allocation === 0 || items === undefined) {
                continue;
            }

            const ordered = [...items].toSorted(
                (a, b) =>
                    compositeRank(a, ranks) - compositeRank(b, ranks) ||
                    compareString(a.expressionId, b.expressionId),
            );

            selectedRecords.push(...pickEvenly(ordered, allocation));
        }
    }

    const selectedIds = new Set(selectedRecords.map((record) => record.expressionId));

    if (selectedRecords.length !== Math.min(targetSize, nonDegenerate.length)) {
        throw new Error(
            `Selected ${selectedRecords.length} records instead of ${Math.min(targetSize, nonDegenerate.length)}`,
        );
    }

    const strata: StratumCoverage[] = [...groups.entries()]
        .map(([key, items]) => {
            const bins = groupBins.get(key);

            if (bins === undefined) {
                throw new Error(`Missing bins for stratum ${key}`);
            }

            return {
                key,
                bins,
                poolCount: items.length,
                selectedCount: items.filter((record) => selectedIds.has(record.expressionId))
                    .length,
            };
        })
        .toSorted((a, b) => compareString(a.key, b.key));

    const metrics: Record<TriageRawMetric, DescriptorMetricCoverage> = {
        deflateRatio: descriptorCoverageFor('deflateRatio', nonDegenerate, selectedRecords),
        sColor: descriptorCoverageFor('sColor', nonDegenerate, selectedRecords),
        gBar: descriptorCoverageFor('gBar', nonDegenerate, selectedRecords),
        clippedRatio: descriptorCoverageFor('clippedRatio', nonDegenerate, selectedRecords),
        luminanceStd: descriptorCoverageFor('luminanceStd', nonDegenerate, selectedRecords),
        luminanceRange90: descriptorCoverageFor('luminanceRange90', nonDegenerate, selectedRecords),
    };
    const shuffled = shuffleDeterministic(
        [...selectedRecords].toSorted((a, b) => compareString(a.expressionId, b.expressionId)),
        createSeed(TRIAGE_SHEET_ORDER_SEED),
    );

    return {
        selected: shuffled,
        anchorIds: [...anchorIds].toSorted(compareString),
        descriptorCoverage: {
            metrics,
            stratification: {
                descriptors: TRIAGE_STRATIFICATION_DESCRIPTORS,
                binCount: TRIAGE_STRATIFICATION_BINS,
                occupiedStratumCount: strata.length,
                selectedStratumCount: strata.filter((stratum) => stratum.selectedCount > 0).length,
                strata,
            },
        },
        scoreDistribution: {
            pool: summarizeMetric(nonDegenerate.map((record) => record.sInt)),
            sheet: summarizeMetric(selectedRecords.map((record) => record.sInt)),
        },
    };
}

export interface FailureSummary {
    readonly degenerateCount: number;
    readonly reasonCounts: Readonly<Record<DegenerateReason, number>>;
    readonly combinationCounts: Readonly<Record<string, number>>;
}

/** Count degenerate failure reasons and the combinations in which they occur. */
export function summarizeFailures(records: readonly RenderedPoolRecord[]): FailureSummary {
    const reasonCounts: Record<DegenerateReason, number> = {
        'non-finite': 0,
        clipped: 0,
        'low-std': 0,
        'low-range': 0,
    };
    const combinationCounts = new Map<string, number>();
    let degenerateCount = 0;

    for (const record of records) {
        if (record.isNonDegenerate) {
            continue;
        }

        degenerateCount++;

        for (const reason of record.failureReasons) {
            reasonCounts[reason]++;
        }

        const combination =
            record.failureReasons.length === 0 ? 'unknown' : record.failureReasons.join('+');

        combinationCounts.set(combination, (combinationCounts.get(combination) ?? 0) + 1);
    }

    const sortedCombinations = [...combinationCounts.entries()].toSorted(([a], [b]) =>
        compareString(a, b),
    );
    const combinationRecord: Record<string, number> = {};

    for (const [combination, count] of sortedCombinations) {
        combinationRecord[combination] = count;
    }

    return {
        degenerateCount,
        reasonCounts,
        combinationCounts: combinationRecord,
    };
}

export interface TriageSheetEntry {
    readonly sheetIndex: number;
    readonly expressionId: string;
    readonly seed: string;
    readonly expression: ExpressionData;
    readonly metrics: RawImageMetrics;
}

export interface TriagePoolSummary {
    readonly requestedAstCount: number;
    readonly seedPrefix: string;
    readonly attempts: number;
    readonly duplicateCount: number;
    readonly uniqueAstCount: number;
    readonly renderedAstCount: number;
    readonly nonDegenerateCount: number;
    readonly nonDegenerateRate: number;
    readonly degenerateCount: number;
    readonly failureReasonCounts: Readonly<Record<DegenerateReason, number>>;
    readonly failureCombinationCounts: Readonly<Record<string, number>>;
}

export interface TriageReport {
    readonly schemaVersion: 1;
    readonly runId: string;
    readonly createdAt: string;
    readonly durationMs: number;
    readonly grammar: Grammar;
    readonly space: ColorSpaceId;
    readonly renderConfigVersion: string;
    readonly scoringVersion: string;
    readonly structuralParams: Readonly<{
        readonly minDepth: number;
        readonly maxDepth: number;
        readonly maxNodes: number;
        readonly shareDepth: number;
    }>;
    readonly pool: TriagePoolSummary;
    readonly descriptorCoverage: TriageDescriptorCoverage;
    readonly scoreDistribution: {
        readonly pool: MetricSummary;
        readonly sheet: MetricSummary;
    };
    readonly selection: {
        readonly targetSheetSize: number;
        readonly selectedCount: number;
        readonly anchorIds: readonly string[];
    };
    readonly sheet: readonly TriageSheetEntry[];
}
