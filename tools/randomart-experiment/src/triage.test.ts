import { weightOf } from '@repo/randomart-core/grammar';
import { OP_NAMES } from '@repo/randomart-core/ops';
import { describe, expect, it } from 'vite-plus/test';

import {
    TRIAGE_GRAMMAR,
    TRIAGE_SPACE,
    collectUniqueExpressions,
    selectTriageSheet,
    summarizeFailures,
    summarizeMetric,
} from './triage.ts';
import type { RenderedPoolRecord } from './triage.ts';

function createRecord(
    index: number,
    overrides: Partial<RenderedPoolRecord> = {},
): RenderedPoolRecord {
    const deflatePermutation = (index * 17) % 80;
    const colorPermutation = (index * 31) % 80;
    const gradientPermutation = (index * 47) % 80;

    return {
        seed: `test-seed-${String(index).padStart(3, '0')}`,
        expressionId: `expr-${String(index).padStart(3, '0')}`,
        isNonDegenerate: true,
        failureReasons: [],
        metrics: {
            deflateRatio: 0.05 + deflatePermutation / 160,
            sColor: colorPermutation / 79,
            gBar: 0.001 + gradientPermutation / 1600,
            clippedRatio: ((index * 13) % 80) / 200,
            luminanceStd: 0.1 + ((index * 23) % 80) / 200,
            luminanceRange90: 0.2 + ((index * 41) % 80) / 200,
        },
        sInt: (index % 10) / 10,
        thumbnail8x8Base64: '',
        ...overrides,
    };
}

describe('collectUniqueExpressions', () => {
    it('collects deterministic unique ASTs from the uniform baseline grammar', () => {
        const first = collectUniqueExpressions(TRIAGE_GRAMMAR, 12);
        const second = collectUniqueExpressions(TRIAGE_GRAMMAR, 12);

        expect(TRIAGE_SPACE).toBe('srgb');
        expect(OP_NAMES).toHaveLength(20);

        for (const name of OP_NAMES) {
            expect(weightOf(TRIAGE_GRAMMAR, name)).toBe(8);
        }

        expect(first.expressions).toHaveLength(12);
        expect(first.duplicateCount).toBe(0);
        expect(new Set(first.expressions.map((item) => item.expressionId)).size).toBe(12);
        expect(first.expressions.map((item) => item.seed)).toEqual(
            second.expressions.map((item) => item.seed),
        );
        expect(first.expressions.map((item) => item.expressionId)).toEqual(
            second.expressions.map((item) => item.expressionId),
        );
    });
});

describe('selectTriageSheet', () => {
    const records = [
        ...Array.from({ length: 80 }, (_, index) => createRecord(index)),
        ...Array.from({ length: 20 }, (_, index) =>
            createRecord(80 + index, {
                isNonDegenerate: false,
                failureReasons: index % 2 === 0 ? ['low-std', 'low-range'] : ['clipped'],
                sInt: 0,
            }),
        ),
    ];

    it('selects non-degenerate records deterministically with descriptor extrema anchors', () => {
        const first = selectTriageSheet(records, 24);
        const second = selectTriageSheet(records, 24);
        const nonDegenerate = records.filter((record) => record.isNonDegenerate);

        expect(first.selected).toHaveLength(24);
        expect(first.selected.filter((record) => !record.isNonDegenerate)).toHaveLength(0);
        expect(new Set(first.selected.map((record) => record.expressionId)).size).toBe(24);
        expect(first.selected.map((record) => record.expressionId)).toEqual(
            second.selected.map((record) => record.expressionId),
        );

        const expectedAnchors = new Set<string>();

        for (const descriptor of ['deflateRatio', 'sColor', 'gBar'] as const) {
            const ordered = [...nonDegenerate].toSorted(
                (a, b) =>
                    (a.metrics[descriptor] ?? 0) - (b.metrics[descriptor] ?? 0) ||
                    a.expressionId.localeCompare(b.expressionId),
            );
            const minRecord = ordered[0];
            const maxRecord = ordered.at(-1);

            if (minRecord !== undefined) {
                expectedAnchors.add(minRecord.expressionId);
            }

            if (maxRecord !== undefined) {
                expectedAnchors.add(maxRecord.expressionId);
            }
        }

        for (const anchorId of expectedAnchors) {
            expect(first.anchorIds).toContain(anchorId);
            expect(first.selected.map((record) => record.expressionId)).toContain(anchorId);
        }

        for (const descriptor of ['deflateRatio', 'sColor', 'gBar'] as const) {
            const coverage = first.descriptorCoverage.metrics[descriptor];

            expect(coverage.sheet.min).toBe(coverage.pool.min);
            expect(coverage.sheet.max).toBe(coverage.pool.max);
        }

        expect(first.descriptorCoverage.stratification.occupiedStratumCount).toBeGreaterThan(10);
        expect(first.descriptorCoverage.stratification.selectedStratumCount).toBeGreaterThan(0);
        expect(
            first.descriptorCoverage.stratification.strata.reduce(
                (sum, stratum) => sum + stratum.selectedCount,
                0,
            ),
        ).toBe(24);
        expect(
            first.descriptorCoverage.stratification.strata.reduce(
                (sum, stratum) => sum + stratum.poolCount,
                0,
            ),
        ).toBe(80);
    });

    it('does not depend on current score and returns the whole pool when undersized', () => {
        const reversed = records.map((record) => ({
            ...record,
            sInt: record.isNonDegenerate ? 1 - record.sInt : 0,
        }));
        const first = selectTriageSheet(records, 24);
        const second = selectTriageSheet(reversed, 24);

        expect(first.selected.map((record) => record.expressionId)).toEqual(
            second.selected.map((record) => record.expressionId),
        );

        const allNonDegenerate = selectTriageSheet(records, 200);

        expect(allNonDegenerate.selected).toHaveLength(80);
        expect(allNonDegenerate.anchorIds).toEqual([]);
    });

    it('rejects an empty non-degenerate pool', () => {
        const degenerateOnly = records.filter((record) => !record.isNonDegenerate);

        expect(() => selectTriageSheet(degenerateOnly, 10)).toThrow(/No non-degenerate records/u);
    });
});

describe('summarizeFailures and summarizeMetric', () => {
    it('counts failure reasons and their combinations without counting non-degenerate records', () => {
        const summary = summarizeFailures([
            createRecord(0),
            createRecord(1, {
                isNonDegenerate: false,
                failureReasons: ['low-std', 'low-range'],
            }),
            createRecord(2, {
                isNonDegenerate: false,
                failureReasons: ['low-std', 'low-range'],
            }),
            createRecord(3, { isNonDegenerate: false, failureReasons: ['clipped'] }),
        ]);

        expect(summary.degenerateCount).toBe(3);
        expect(summary.reasonCounts).toEqual({
            'non-finite': 0,
            clipped: 1,
            'low-std': 2,
            'low-range': 2,
        });
        expect(summary.combinationCounts).toEqual({
            clipped: 1,
            'low-std+low-range': 2,
        });
    });

    it('summarizes metric quartiles and extremes', () => {
        expect(summarizeMetric([4, 1, 3, 2])).toEqual({
            count: 4,
            min: 1,
            p25: 1.75,
            median: 2.5,
            p75: 3.25,
            max: 4,
        });
    });
});
