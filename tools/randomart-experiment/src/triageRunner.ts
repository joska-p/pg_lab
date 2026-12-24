import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { serialize } from '@repo/randomart-core/tree';

import { encodePngRgb } from './png.ts';
import { RENDER_CONFIG_VERSION } from './render.ts';
import { IMAGE_SIZE, SCORING_VERSION } from './scoring.ts';
import { allocateRunDirectory } from './storage.ts';
import {
    DEFAULT_TRIAGE_POOL_SIZE,
    DEFAULT_TRIAGE_SHEET_SIZE,
    TRIAGE_GRAMMAR,
    TRIAGE_SCHEMA_VERSION,
    TRIAGE_SEED_PREFIX,
    TRIAGE_SPACE,
    TRIAGE_STRUCTURAL_PINS,
    buildPoolRecord,
    collectUniqueExpressions,
    selectTriageSheet,
    summarizeFailures,
} from './triage.ts';
import type { RenderedPoolRecord, TriageReport, TriageSheetEntry } from './triage.ts';
import { buildTriageSheetHtml } from './triageSheet.ts';
import { SeedWorkerPool } from './workerPool.ts';
import type { EvaluatedSeedResult } from './workerPool.ts';

const DEFAULT_TRIAGE_SLUG = 'uniform-srgb-triage';

export interface RunTriageOptions {
    readonly rootDir: string;
    readonly slug?: string;
    readonly poolSize?: number;
    readonly sheetSize?: number;
    readonly seedPrefix?: string;
}

export interface RunTriageResult {
    readonly runId: string;
    readonly runDir: string;
    readonly htmlPath: string;
    readonly reportPath: string;
    readonly poolPath: string;
    readonly report: TriageReport;
}

/** Generate the deterministic expression pool, triage sheet HTML and reproducible metadata. */
export async function runTriage(options: RunTriageOptions): Promise<RunTriageResult> {
    const startMs = Date.now();
    const now = new Date(startMs);
    const createdAt = now.toISOString();
    const poolSize = options.poolSize ?? DEFAULT_TRIAGE_POOL_SIZE;
    const sheetSize = options.sheetSize ?? DEFAULT_TRIAGE_SHEET_SIZE;
    const seedPrefix = options.seedPrefix ?? TRIAGE_SEED_PREFIX;
    const slug = options.slug ?? DEFAULT_TRIAGE_SLUG;

    if (!Number.isInteger(poolSize) || poolSize < 1) {
        throw new RangeError(`poolSize must be a positive integer, got ${poolSize}`);
    }

    if (!Number.isInteger(sheetSize) || sheetSize < 1) {
        throw new RangeError(`sheetSize must be a positive integer, got ${sheetSize}`);
    }

    const collection = collectUniqueExpressions(TRIAGE_GRAMMAR, poolSize, { seedPrefix });

    if (collection.expressions.length !== poolSize) {
        throw new Error(
            `Collected ${collection.expressions.length} unique ASTs instead of ${poolSize} after ${collection.attempts} attempts`,
        );
    }

    const { runId, runDir } = await allocateRunDirectory(options.rootDir, slug, now);
    const pool = new SeedWorkerPool();
    let rendered: readonly EvaluatedSeedResult[];

    try {
        rendered = await pool.renderGrammarTiles(
            TRIAGE_GRAMMAR,
            TRIAGE_SPACE,
            collection.expressions.map((expression) => expression.seed),
        );
    } finally {
        await pool.close();
    }

    if (rendered.length !== collection.expressions.length) {
        throw new Error(
            `Rendered ${rendered.length} tiles for ${collection.expressions.length} unique ASTs`,
        );
    }

    const expressionById = new Map(
        collection.expressions.map((expression) => [expression.expressionId, expression]),
    );
    const rgbBytesById = new Map<string, Uint8Array>();
    const records: RenderedPoolRecord[] = [];

    for (const [index, expression] of collection.expressions.entries()) {
        const renderedSeed = rendered[index];

        if (renderedSeed === undefined) {
            throw new Error(`Missing rendered seed at index ${index}`);
        }

        if (renderedSeed.seed !== expression.seed) {
            throw new Error(
                `Rendered seed mismatch at index ${index}: expected ${expression.seed}, got ${renderedSeed.seed}`,
            );
        }

        if (renderedSeed.rgbBytes === undefined) {
            throw new Error(`Missing RGB bytes for expression ${expression.expressionId}`);
        }

        records.push(buildPoolRecord(expression, renderedSeed.score, renderedSeed.thumbnailBytes));
        rgbBytesById.set(expression.expressionId, renderedSeed.rgbBytes);
    }

    const selection = selectTriageSheet(records, sheetSize);
    const tileDataUris = new Map<string, string>();
    const sheetEntries: TriageSheetEntry[] = [];

    for (const [index, record] of selection.selected.entries()) {
        const expression = expressionById.get(record.expressionId);
        const rgbBytes = rgbBytesById.get(record.expressionId);

        if (expression === undefined) {
            throw new Error(`Missing expression metadata for ${record.expressionId}`);
        }

        if (rgbBytes === undefined) {
            throw new Error(`Missing rendered RGB bytes for ${record.expressionId}`);
        }

        const png = encodePngRgb(IMAGE_SIZE, IMAGE_SIZE, rgbBytes);

        tileDataUris.set(record.expressionId, `data:image/png;base64,${png.toString('base64')}`);
        sheetEntries.push({
            sheetIndex: index + 1,
            expressionId: record.expressionId,
            seed: record.seed,
            expression: serialize(expression.expression),
            metrics: record.metrics,
        });
    }

    const failures = summarizeFailures(records);
    const nonDegenerateCount = records.length - failures.degenerateCount;
    const report: TriageReport = {
        schemaVersion: TRIAGE_SCHEMA_VERSION,
        runId,
        createdAt,
        durationMs: Date.now() - startMs,
        grammar: TRIAGE_GRAMMAR,
        space: TRIAGE_SPACE,
        renderConfigVersion: RENDER_CONFIG_VERSION,
        scoringVersion: SCORING_VERSION,
        structuralParams: TRIAGE_STRUCTURAL_PINS,
        pool: {
            requestedAstCount: poolSize,
            seedPrefix,
            attempts: collection.attempts,
            duplicateCount: collection.duplicateCount,
            uniqueAstCount: collection.expressions.length,
            renderedAstCount: records.length,
            nonDegenerateCount,
            nonDegenerateRate: nonDegenerateCount / records.length,
            degenerateCount: failures.degenerateCount,
            failureReasonCounts: failures.reasonCounts,
            failureCombinationCounts: failures.combinationCounts,
        },
        descriptorCoverage: selection.descriptorCoverage,
        scoreDistribution: selection.scoreDistribution,
        selection: {
            targetSheetSize: sheetSize,
            selectedCount: selection.selected.length,
            anchorIds: selection.anchorIds,
        },
        sheet: sheetEntries,
    };

    const htmlPath = join(runDir, 'index.html');
    const reportPath = join(runDir, 'report.json');
    const poolPath = join(runDir, 'pool.jsonl');
    const poolJsonl = `${records.map((record) => JSON.stringify(record)).join('\n')}\n`;

    await Promise.all([
        writeFile(htmlPath, buildTriageSheetHtml(report, tileDataUris)),
        writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`),
        writeFile(poolPath, poolJsonl),
    ]);

    return { runId, runDir, htmlPath, reportPath, poolPath, report };
}
