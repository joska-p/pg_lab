import { appendFile, mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { isColorSpaceId } from '@repo/randomart-core/colors';
import type { ColorSpaceId } from '@repo/randomart-core/colors';
import { createGrammar, grammarKey } from '@repo/randomart-core/grammar';
import type { Grammar } from '@repo/randomart-core/grammar';
import { isOpName } from '@repo/randomart-core/ops';
import type { OpName } from '@repo/randomart-core/ops';

import type { ArchiveElite, GridSchema } from './mapElites.ts';
import type { DegenerateReason, GrammarScoreSummary } from './scoring.ts';

export interface ExternalReferenceGrammar {
    readonly id: string;
    readonly label: string;
    readonly description?: string;
    readonly grammar: Grammar;
    readonly space: ColorSpaceId;
}

export interface LineageManifest {
    readonly id: string;
    readonly createdAt: string;
    readonly scoringVersion: string;
    readonly scoringParams: Readonly<Record<string, number>>;
    readonly renderConfigVersion: string;
    readonly renderConfig: Readonly<{
        readonly imageSize: number;
        readonly thumbnailSize: number;
        readonly phase: number;
        readonly backend: 'cpu';
    }>;
    readonly structuralBounds: Readonly<{
        readonly minDepth: number;
        readonly maxDepth: number;
        readonly maxNodes: number;
        readonly shareDepth: number;
    }>;
    readonly spacePolicy: ColorSpaceId;
    readonly gridSchema: GridSchema;
    readonly rngMode: 'sequential-exp1' | 'per-step-derived';
    readonly initSeed: string;
    readonly mutationSeed: string;
    readonly evaluationSeeds: readonly string[];
    readonly forkedFrom?: Readonly<{
        readonly lineageId: string;
        readonly step: number;
        readonly reason: string;
    }>;
}

export interface CandidateRecord {
    readonly id: string;
    readonly fingerprint: string;
    readonly grammar: Grammar;
    readonly space: ColorSpaceId;
    readonly origin: 'init' | 'mutation' | 'preset' | 'imported';
    readonly parentId?: string;
    readonly step?: number;
    readonly createdAt: string;
}

export interface RawEvalRecord {
    readonly candidateId: string;
    readonly seed: string;
    readonly renderConfigVersion: string;
    readonly clippedRatio?: number;
    readonly luminanceStd?: number;
    readonly luminanceRange90?: number;
    readonly failureReasons: readonly DegenerateReason[];
    readonly deflateRatio?: number;
    readonly sColor: number;
    readonly gBar: number;
    readonly thumbnail8x8Base64: string;
}

export interface LineageStateSnapshot {
    readonly lineageId: string;
    readonly lastCommittedStep: number;
    readonly updatedAt: string;
    readonly archiveElites: readonly ArchiveElite[];
    readonly presetSummaries: Readonly<Record<string, GrammarScoreSummary>>;
    readonly initialRandomIds: readonly string[];
}

export function canonicalCandidateFingerprint(grammar: Grammar, space: ColorSpaceId): string {
    return JSON.stringify([space, grammarKey(grammar)]);
}

function pad2(value: number): string {
    return String(value).padStart(2, '0');
}

export function formatRunTimestamp(date: Date): string {
    return (
        `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}-` +
        `${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}`
    );
}

function sanitizeSlug(raw: string): string {
    const cleaned = raw
        .toLowerCase()
        .replaceAll(/[^a-z0-9-]+/gu, '-')
        .replaceAll(/^-+|-+$/gu, '');

    return cleaned.length > 0 ? cleaned : 'run';
}

function isEnoentError(error: unknown): boolean {
    return (
        typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT'
    );
}

async function pathExists(target: string): Promise<boolean> {
    try {
        await stat(target);

        return true;
    } catch (error) {
        if (isEnoentError(error)) {
            return false;
        }

        throw error;
    }
}

/**
 * Allocate a fresh, non-overwriting run directory under `<rootDir>/runs/<YYYYMMDD-HHmmss>-<slug>/`.
 * Appends `-2`, `-3`, ... on same-second collisions.
 */
export async function allocateRunDirectory(
    rootDir: string,
    slug: string,
    now = new Date(),
): Promise<{ readonly runId: string; readonly runDir: string }> {
    const runsRoot = join(rootDir, 'runs');

    await mkdir(runsRoot, { recursive: true });

    const baseId = `${formatRunTimestamp(now)}-${sanitizeSlug(slug)}`;

    for (let attempt = 1; attempt < 1000; attempt++) {
        const runId = attempt === 1 ? baseId : `${baseId}-${attempt}`;
        const runDir = join(runsRoot, runId);

        if (!(await pathExists(runDir))) {
            await mkdir(runDir, { recursive: true });

            return { runId, runDir };
        }
    }

    throw new Error(`Could not allocate a unique run directory for ${baseId}`);
}

export function lineagePaths(rootDir: string, lineageId: string) {
    const dir = join(rootDir, 'lineages', sanitizeSlug(lineageId));

    return {
        dir,
        manifest: join(dir, 'lineage.json'),
        state: join(dir, 'state.json'),
        stateTmp: join(dir, 'state.json.tmp'),
        candidates: join(dir, 'candidates.jsonl'),
        evals: join(dir, 'evals.jsonl'),
    };
}

/**
 * Persist a lineage manifest, append candidate/eval JSONL logs first, and then atomically commit
 * `state.json` via write-then-rename.
 */
export async function saveLineageCheckpoint(
    rootDir: string,
    manifest: LineageManifest,
    candidates: readonly CandidateRecord[],
    evals: readonly RawEvalRecord[],
    state: LineageStateSnapshot,
): Promise<string> {
    const paths = lineagePaths(rootDir, manifest.id);

    await mkdir(paths.dir, { recursive: true });
    await writeFile(paths.manifest, `${JSON.stringify(manifest, null, 2)}\n`);

    if (candidates.length > 0) {
        const payload = `${candidates.map((item) => JSON.stringify(item)).join('\n')}\n`;

        await appendFile(paths.candidates, payload);
    }

    if (evals.length > 0) {
        const payload = `${evals.map((item) => JSON.stringify(item)).join('\n')}\n`;

        await appendFile(paths.evals, payload);
    }

    await writeFile(paths.stateTmp, `${JSON.stringify(state, null, 2)}\n`);
    await rename(paths.stateTmp, paths.state);

    return paths.dir;
}

/** Create fresh empty JSONL logs before starting a new lineage run so re-runs do not mix logs. */
export async function resetOrEnsureNewLineage(rootDir: string, lineageId: string): Promise<string> {
    const paths = lineagePaths(rootDir, lineageId);

    if (await pathExists(paths.manifest)) {
        throw new Error(
            `Lineage "${lineageId}" already exists at ${paths.dir}. Choose a new --lineage id to avoid overwriting history.`,
        );
    }

    await mkdir(paths.dir, { recursive: true });

    return paths.dir;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseReferenceEntry(entry: unknown, index: number): ExternalReferenceGrammar {
    if (!isRecord(entry)) {
        throw new Error(`Reference grammar at index ${index} must be an object`);
    }

    const id = entry['id'];
    const space = entry['space'];
    const rawGrammar = entry['grammar'];
    const label = entry['label'];
    const description = entry['description'];

    if (typeof id !== 'string' || id.trim().length === 0) {
        throw new Error(`Reference grammar at index ${index} is missing a non-empty string "id"`);
    }

    if (typeof space !== 'string' || !isColorSpaceId(space)) {
        throw new Error(`Reference grammar "${id}" has invalid color space: ${String(space)}`);
    }

    if (!isRecord(rawGrammar)) {
        throw new Error(`Reference grammar "${id}" is missing a "grammar" object`);
    }

    const rawWeights = rawGrammar['weights'];

    if (!isRecord(rawWeights)) {
        throw new Error(`Reference grammar "${id}" is missing a "weights" object`);
    }

    const weights: Partial<Record<OpName, number>> = {};

    for (const [name, value] of Object.entries(rawWeights)) {
        if (!isOpName(name)) {
            throw new Error(`Reference grammar "${id}" has unknown operator: ${name}`);
        }

        if (typeof value !== 'number') {
            throw new Error(`Reference grammar "${id}" weight for "${name}" must be a number`);
        }

        weights[name] = value;
    }

    const readIntField = (field: string): number => {
        const value = rawGrammar[field];

        if (typeof value !== 'number') {
            throw new Error(`Reference grammar "${id}" field "${field}" must be a number`);
        }

        return value;
    };

    const grammar = createGrammar({
        weights,
        minDepth: readIntField('minDepth'),
        maxDepth: readIntField('maxDepth'),
        maxNodes: readIntField('maxNodes'),
        shareDepth: readIntField('shareDepth'),
    });

    return {
        id: id.trim(),
        label: typeof label === 'string' && label.trim().length > 0 ? label.trim() : id.trim(),
        ...(typeof description === 'string' && description.trim().length > 0
            ? { description: description.trim() }
            : {}),
        grammar,
        space,
    };
}

/** Load and validate an optional external reference grammars JSON file. */
export async function loadReferenceGrammars(filePath: string): Promise<ExternalReferenceGrammar[]> {
    const raw = await readFile(filePath, 'utf8');
    const parsed: unknown = JSON.parse(raw);

    let list: unknown[];

    if (Array.isArray(parsed)) {
        list = parsed;
    } else if (isRecord(parsed) && Array.isArray(parsed['references'])) {
        list = parsed['references'];
    } else if (isRecord(parsed) && Array.isArray(parsed['presets'])) {
        list = parsed['presets'];
    } else {
        throw new Error(
            'Reference grammars JSON must be an array or an object with a "references" or "presets" array',
        );
    }

    return list.map((entry, index) => parseReferenceEntry(entry, index));
}
