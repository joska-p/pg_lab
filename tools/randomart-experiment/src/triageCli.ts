import { resolve } from 'node:path';

import { runTriage } from './triageRunner.ts';
import type { RunTriageOptions } from './triageRunner.ts';

interface TriageCliArgs {
    readonly rootDir: string;
    readonly slug?: string;
    readonly poolSize?: number;
    readonly sheetSize?: number;
    readonly seedPrefix?: string;
}

function readFlagValue(args: readonly string[], index: number, flag: string): string {
    const value = args[index + 1];

    if (value === undefined || value.startsWith('--')) {
        throw new Error(`Flag ${flag} requires a value`);
    }

    return value;
}

function parsePositiveInteger(value: string, flag: string): number {
    const parsed = Number(value);

    if (!Number.isInteger(parsed) || parsed < 1) {
        throw new Error(`Flag ${flag} requires a positive integer, got "${value}"`);
    }

    return parsed;
}

function parseArgs(argv: readonly string[], defaultRootDir: string): TriageCliArgs {
    let rootDir = defaultRootDir;
    let slug: string | undefined;
    let poolSize: number | undefined;
    let sheetSize: number | undefined;
    let seedPrefix: string | undefined;

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];

        if (arg === undefined) {
            continue;
        }

        if (arg === '--out') {
            rootDir = resolve(readFlagValue(argv, i, arg));
            i++;
        } else if (arg === '--slug') {
            slug = readFlagValue(argv, i, arg);
            i++;
        } else if (arg === '--pool') {
            poolSize = parsePositiveInteger(readFlagValue(argv, i, arg), arg);
            i++;
        } else if (arg === '--sheet') {
            sheetSize = parsePositiveInteger(readFlagValue(argv, i, arg), arg);
            i++;
        } else if (arg === '--seed-prefix') {
            seedPrefix = readFlagValue(argv, i, arg);
            i++;
        } else if (arg.startsWith('--')) {
            throw new Error(`Unknown flag: ${arg}`);
        } else {
            rootDir = resolve(arg);
        }
    }

    return {
        rootDir,
        ...(slug === undefined ? {} : { slug }),
        ...(poolSize === undefined ? {} : { poolSize }),
        ...(sheetSize === undefined ? {} : { sheetSize }),
        ...(seedPrefix === undefined ? {} : { seedPrefix }),
    };
}

async function main(): Promise<void> {
    const defaultRootDir = resolve(import.meta.dirname, '../../../.reports/randomart-experiment');
    const args = parseArgs(process.argv.slice(2), defaultRootDir);
    const options: RunTriageOptions = args;

    console.log(`Generating RandomArt uniform sRGB triage sheet -> ${args.rootDir}`);

    const result = await runTriage(options);
    const { report } = result;
    const pool = report.pool;

    console.log(`Run: ${result.runId}`);
    console.log(`Artifacts: ${result.runDir}`);
    console.log(`HTML: ${result.htmlPath}`);
    console.log(
        `Pool: ${pool.renderedAstCount} rendered ASTs (${pool.uniqueAstCount} unique, ${pool.attempts} seeds, ${pool.duplicateCount} duplicates) | non-degenerate ${pool.nonDegenerateCount} (${(pool.nonDegenerateRate * 100).toFixed(1)}%)`,
    );
    console.log(
        `Sheet: ${report.sheet.length} stratified images | strata ${report.descriptorCoverage.stratification.selectedStratumCount}/${report.descriptorCoverage.stratification.occupiedStratumCount} | duration ${(report.durationMs / 1000).toFixed(1)}s`,
    );
    console.log(
        `Next: open ${result.htmlPath}, label images, and export labels.json beside report.json.`,
    );
    console.log(
        `Run with --slug/--pool/--sheet/--seed-prefix to reproduce; seed prefix "${pool.seedPrefix}".`,
    );
}

// Private CLI entry point, never imported via require(esm).
// oxlint-disable-next-line node/no-top-level-await
await main();
