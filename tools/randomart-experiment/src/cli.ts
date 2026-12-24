import { resolve } from 'node:path';

import { runExperiment } from './experiment.ts';

interface CliArgs {
    readonly rootDir: string;
    readonly slug?: string;
    readonly lineageId?: string;
    readonly refsPath?: string;
}

function readFlagValue(args: readonly string[], index: number, flag: string): string {
    const value = args[index + 1];

    if (value === undefined || value.startsWith('--')) {
        throw new Error(`Flag ${flag} requires a value`);
    }

    return value;
}

function parseArgs(argv: readonly string[], defaultRootDir: string): CliArgs {
    let rootDir = defaultRootDir;
    let slug: string | undefined;
    let lineageId: string | undefined;
    let refsPath: string | undefined;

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
        } else if (arg === '--lineage') {
            lineageId = readFlagValue(argv, i, arg);
            i++;
        } else if (arg === '--refs') {
            refsPath = resolve(readFlagValue(argv, i, arg));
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
        ...(lineageId === undefined ? {} : { lineageId }),
        ...(refsPath === undefined ? {} : { refsPath }),
    };
}

async function main(): Promise<void> {
    const defaultRootDir = resolve(import.meta.dirname, '../../../.reports/randomart-experiment');
    const args = parseArgs(process.argv.slice(2), defaultRootDir);

    console.log(`Running RandomArt validation experiment -> ${args.rootDir}`);

    const { runId, runDir, lineageDir, report } = await runExperiment(args);
    const sep = report.phase1.separability;
    const p2 = report.phase2.metrics;

    console.log(`Run: ${runId}`);
    console.log(`Artifacts: ${runDir}`);
    console.log(`Lineage: ${lineageDir}`);
    console.log(
        `Done in ${(report.durationMs / 1000).toFixed(1)}s | Phase 1: ${sep.passed ? 'PASS' : 'FAIL'} (top10=${sep.top10Mean.toFixed(4)}, median=${sep.median.toFixed(4)}, iqr=${sep.iqr.toFixed(4)}) | Phase 2: ${p2.passed ? 'PASS' : 'FAIL'} (cells=${p2.coveredCellCount}/${p2.totalCellCount}, qualified=${p2.qualifiedBeatingCellCount})`,
    );
}

// Private CLI entry point, never imported via require(esm).
// oxlint-disable-next-line node/no-top-level-await
await main();
