import { resolve } from 'node:path';

import { runExperiment } from './experiment.ts';

async function main(): Promise<void> {
    const defaultOutDir = resolve(import.meta.dirname, '../../../.reports/randomart-experiment');
    const outputDir = process.argv[2] ? resolve(process.argv[2]) : defaultOutDir;

    console.log(`Running RandomArt validation experiment -> ${outputDir}`);

    const report = await runExperiment(outputDir);
    const sep = report.phase1.separability;
    const p2 = report.phase2.metrics;

    console.log(
        `Done in ${(report.durationMs / 1000).toFixed(1)}s | Phase 1: ${sep.passed ? 'PASS' : 'FAIL'} (top10=${sep.top10Mean.toFixed(4)}, median=${sep.median.toFixed(4)}, iqr=${sep.iqr.toFixed(4)}) | Phase 2: ${p2.passed ? 'PASS' : 'FAIL'} (cells=${p2.coveredCellCount}/${p2.totalCellCount}, qualified=${p2.qualifiedBeatingCellCount})`,
    );
}

// Private CLI entry point, never imported via require(esm).
// oxlint-disable-next-line node/no-top-level-await
await main();
