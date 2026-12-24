import type { ColorSpaceId } from '@repo/randomart-core/colors';
import { weightOf } from '@repo/randomart-core/grammar';
import type { Grammar } from '@repo/randomart-core/grammar';
import { OP_NAMES } from '@repo/randomart-core/ops';

import type { ArchiveElite, CandidateLineage, DescriptorRange, GridSchema } from './mapElites.ts';
import { MAX_CLIPPED_RATIO, MIN_LUMINANCE_IQR90, MIN_LUMINANCE_STD } from './scoring.ts';
import type { DegenerateReason, GrammarScoreSummary, ImageScore } from './scoring.ts';

export interface PerSeedReport {
    readonly seed: string;
    readonly isNonDegenerate: boolean;
    readonly failureReasons: readonly DegenerateReason[];
    readonly clippedRatio?: number;
    readonly luminanceStd?: number;
    readonly luminanceRange90?: number;
    readonly deflateRatio?: number;
    readonly sComp: number;
    readonly sColor: number;
    readonly sGrad: number;
    readonly gBar: number;
    readonly sInt: number;
}

export interface GrammarReportEntry {
    readonly id: string;
    readonly label?: string;
    readonly description?: string;
    readonly fingerprint: string;
    readonly lineage: CandidateLineage;
    readonly grammar: Grammar;
    readonly space: ColorSpaceId;
    readonly summary: GrammarScoreSummary;
    readonly perSeed?: readonly PerSeedReport[];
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
    readonly qualifiedCount: number;
    readonly qualifiedBeatingCellCount: number;
    readonly passed: boolean;
}

export interface ReportArchiveElite extends ArchiveElite {
    readonly space: ColorSpaceId;
    readonly fingerprint: string;
    readonly isQualified: boolean;
    readonly beatsBaselines: boolean;
    readonly perSeed: readonly PerSeedReport[];
}

export interface ExperimentReport {
    readonly schemaVersion: 2;
    readonly runId: string;
    readonly lineageId: string;
    readonly createdAt: string;
    readonly scoringVersion: string;
    readonly scoringParams: Readonly<Record<string, number>>;
    readonly renderConfigVersion: string;
    readonly globalSeeds: {
        readonly init: string;
        readonly mutation: string;
        readonly rngMode: 'sequential-exp1' | 'per-step-derived';
        readonly evaluationSeeds: readonly string[];
    };
    readonly structuralParams: Readonly<{
        readonly minDepth: number;
        readonly maxDepth: number;
        readonly maxNodes: number;
        readonly shareDepth: number;
        readonly space: ColorSpaceId;
    }>;
    readonly thresholds: Readonly<{
        readonly minTop10Margin: number;
        readonly minTop10Ratio: number;
        readonly minIqr: number;
        readonly minCoveredCellCount: number;
        readonly minQualifiedBeatingCellCount: number;
        readonly minNonDegenerateRate: number;
        readonly minSeedDiversity: number;
        readonly minLuminanceStd: number;
        readonly minLuminanceIqr90: number;
        readonly maxClippedRatio: number;
    }>;
    readonly durationMs: number;
    readonly phase1: {
        readonly separability: SeparabilityMetrics;
        readonly presets: readonly GrammarReportEntry[];
        readonly references: readonly GrammarReportEntry[];
        readonly top5: readonly GrammarReportEntry[];
        readonly median5: readonly GrammarReportEntry[];
        readonly bottom5: readonly GrammarReportEntry[];
        readonly allRandom: readonly GrammarReportEntry[];
    };
    readonly phase2: {
        readonly gridSchema: GridSchema;
        readonly metrics: Phase2Metrics;
        readonly elites: readonly ReportArchiveElite[];
    };
    readonly decisionNote: {
        readonly signalPrerequisite: 'MET' | 'NOT MET';
        readonly qdBaselineSufficiency: 'SUFFICIENT' | 'INSUFFICIENT';
        readonly utilityTriggers: string;
        readonly recommendation: string;
    };
}

export function toPerSeedReport(seed: string, score: ImageScore): PerSeedReport {
    return {
        seed,
        isNonDegenerate: score.isNonDegenerate,
        failureReasons: score.failureReasons,
        ...(score.clippedRatio === undefined ? {} : { clippedRatio: score.clippedRatio }),
        ...(score.luminanceStd === undefined ? {} : { luminanceStd: score.luminanceStd }),
        ...(score.luminanceRange90 === undefined
            ? {}
            : { luminanceRange90: score.luminanceRange90 }),
        ...(score.deflateRatio === undefined ? {} : { deflateRatio: score.deflateRatio }),
        sComp: score.sComp,
        sColor: score.sColor,
        sGrad: score.sGrad,
        gBar: score.gBar,
        sInt: score.sInt,
    };
}

function escapeHtml(text: string): string {
    return text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

function escapeJsonForScript(value: unknown): string {
    return JSON.stringify(value).replaceAll('<', String.raw`\u003c`);
}

function fmt(value: number, digits = 4): string {
    return Number.isFinite(value) ? value.toFixed(digits) : 'Inf';
}

function pct(value: number, digits = 1): string {
    return `${(value * 100).toFixed(digits)}%`;
}

function reasonBadgeCode(reason: DegenerateReason): string {
    switch (reason) {
        case 'non-finite': {
            return 'NaN';
        }
        case 'clipped': {
            return 'CLIP';
        }
        case 'low-std': {
            return 'STD';
        }
        case 'low-range': {
            return 'RNG';
        }
    }
}

function formatLineageLabel(lineage: CandidateLineage): string {
    switch (lineage.source) {
        case 'preset': {
            return 'preset';
        }
        case 'ref': {
            return 'ref';
        }
        case 'init': {
            return 'init';
        }
        case 'mutation': {
            if (lineage.parentId !== undefined && lineage.step !== undefined) {
                return `mutation(${lineage.parentId} @ ${lineage.step})`;
            }

            if (lineage.step !== undefined) {
                return `mutation(@ ${lineage.step})`;
            }

            return 'mutation';
        }
    }
}

function formatShortOrigin(lineage: CandidateLineage): string {
    if (lineage.source === 'mutation' && lineage.step !== undefined) {
        return `mut @${lineage.step}`;
    }

    return lineage.source;
}

function formatFailureTooltip(seedReport: PerSeedReport): string {
    if (seedReport.isNonDegenerate) {
        return `${seedReport.seed} | sInt=${fmt(seedReport.sInt)} sComp=${fmt(seedReport.sComp)} sColor=${fmt(seedReport.sColor)} sGrad=${fmt(seedReport.sGrad)} gBar=${fmt(seedReport.gBar)}`;
    }

    const parts: string[] = [];

    for (const reason of seedReport.failureReasons) {
        if (reason === 'non-finite') {
            parts.push('NaN: non-finite pixel channel');
        } else if (reason === 'clipped') {
            const val =
                seedReport.clippedRatio === undefined ? 'n/a' : pct(seedReport.clippedRatio);

            parts.push(`CLIP: ${val} >= ${pct(MAX_CLIPPED_RATIO, 0)}`);
        } else if (reason === 'low-std') {
            const val =
                seedReport.luminanceStd === undefined ? 'n/a' : fmt(seedReport.luminanceStd);

            parts.push(`STD: σL=${val} < ${MIN_LUMINANCE_STD.toFixed(2)}`);
        } else if (reason === 'low-range') {
            const val =
                seedReport.luminanceRange90 === undefined
                    ? 'n/a'
                    : fmt(seedReport.luminanceRange90);

            parts.push(`RNG: P95-P5=${val} < ${MIN_LUMINANCE_IQR90.toFixed(2)}`);
        }
    }

    return `${seedReport.seed} | DEGENERATE — ${parts.join(' | ')}`;
}

function weightEntries(
    grammar: Grammar,
): readonly { readonly name: string; readonly value: number }[] {
    return OP_NAMES.map((name) => ({ name, value: weightOf(grammar, name) })).filter(
        (entry) => entry.value > 0,
    );
}

function summarizeWeights(grammar: Grammar): string {
    const entries = weightEntries(grammar).toSorted((a, b) => b.value - a.value);
    const preview = entries
        .slice(0, 6)
        .map((e) => `${e.name}:${e.value}`)
        .join(' ');
    const remaining = entries.length - 6;

    return remaining > 0 ? `${preview} +${remaining}` : preview;
}

function tileKey(fingerprint: string, seed: string): string {
    return `${fingerprint}::${seed}`;
}

function pickMosaicSeeds(perSeed: readonly PerSeedReport[], limit = 4): readonly PerSeedReport[] {
    const valid = perSeed.filter((s) => s.isNonDegenerate);
    const invalid = perSeed.filter((s) => !s.isNonDegenerate);
    const ordered = [...valid, ...invalid];

    return ordered.slice(0, limit);
}

function passBadge(passed: boolean): string {
    return `<span class="status-badge ${passed ? 'status-pass' : 'status-fail'}">${passed ? 'PASS' : 'FAIL'}</span>`;
}

function renderScoreHistogramSvg(report: ExperimentReport): string {
    const scores = report.phase1.allRandom.map((item) => item.summary.score);
    const sep = report.phase1.separability;
    const defaultScore = report.phase1.presets.find((p) => p.id === 'default')?.summary.score;

    const width = 760;
    const height = 210;
    const padLeft = 44;
    const padRight = 24;
    const padTop = 32;
    const padBottom = 34;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const maxScoreCandidate = Math.max(sep.max, sep.top10Mean, defaultScore ?? 0, 0.5);
    const xMax = Math.min(1, Math.ceil(maxScoreCandidate * 10) / 10 + 0.05);
    const binCount = 16;
    const bins = Array.from({ length: binCount }, () => 0);

    for (const s of scores) {
        const idx = Math.min(binCount - 1, Math.max(0, Math.floor((s / xMax) * binCount)));

        bins[idx] = (bins[idx] ?? 0) + 1;
    }

    const maxCount = Math.max(1, ...bins);
    const barW = plotW / binCount;
    const xOf = (value: number): number => padLeft + Math.min(1, Math.max(0, value / xMax)) * plotW;

    const bars = bins
        .map((count, i) => {
            const h = (count / maxCount) * plotH;
            const x = padLeft + i * barW + 1;
            const y = padTop + plotH - h;
            const lo = ((i / binCount) * xMax).toFixed(2);
            const hi = (((i + 1) / binCount) * xMax).toFixed(2);

            return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(1, barW - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="2" class="hist-bar"><title>[${lo}, ${hi}): ${count} grammars</title></rect>`;
        })
        .join('');

    const markers: {
        readonly label: string;
        readonly value: number;
        readonly cls: string;
        readonly row: number;
    }[] = [
        { label: `P25 ${sep.p25.toFixed(3)}`, value: sep.p25, cls: 'mk-iqr', row: 0 },
        { label: `Med ${sep.median.toFixed(3)}`, value: sep.median, cls: 'mk-med', row: 1 },
        { label: `P75 ${sep.p75.toFixed(3)}`, value: sep.p75, cls: 'mk-iqr', row: 0 },
        {
            label: `Top10% ${sep.top10Mean.toFixed(3)}`,
            value: sep.top10Mean,
            cls: 'mk-top',
            row: 1,
        },
    ];

    if (defaultScore !== undefined) {
        markers.push({
            label: `default ${defaultScore.toFixed(3)}`,
            value: defaultScore,
            cls: 'mk-def',
            row: 2,
        });
    }

    const markerSvg = markers
        .map((m) => {
            const x = xOf(m.value);
            let labelY = padTop + plotH - 8;

            if (m.row === 0) {
                labelY = 12;
            } else if (m.row === 1) {
                labelY = 24;
            }

            let anchor = 'middle';

            if (x > width - 105) {
                anchor = 'end';
            } else if (x < 85) {
                anchor = 'start';
            }

            return `<g class="${m.cls}"><line x1="${x.toFixed(1)}" y1="${padTop}" x2="${x.toFixed(1)}" y2="${padTop + plotH}" stroke-width="1.5" stroke-dasharray="4 3" /><text x="${x.toFixed(1)}" y="${labelY}" text-anchor="${anchor}" class="hist-mk-label">${escapeHtml(m.label)}</text></g>`;
        })
        .join('');

    const ticks: string[] = [];
    const tickStep = xMax <= 0.6 ? 0.1 : 0.2;

    for (let v = 0; v <= xMax + 0.001; v += tickStep) {
        const x = xOf(v);

        ticks.push(
            `<g><line x1="${x.toFixed(1)}" y1="${padTop + plotH}" x2="${x.toFixed(1)}" y2="${padTop + plotH + 4}" class="hist-axis" /><text x="${x.toFixed(1)}" y="${padTop + plotH + 17}" text-anchor="middle" class="hist-tick">${v.toFixed(1)}</text></g>`,
        );
    }

    return `<svg viewBox="0 0 ${width} ${height}" class="histogram" role="img" aria-label="Phase 1 score distribution histogram for ${scores.length} random grammars">
        <rect x="${padLeft}" y="${padTop}" width="${plotW}" height="${plotH}" class="hist-bg" />
        ${bars}
        ${markerSvg}
        <line x1="${padLeft}" y1="${padTop + plotH}" x2="${padLeft + plotW}" y2="${padTop + plotH}" class="hist-axis" />
        ${ticks.join('')}
        <text x="${padLeft + plotW / 2}" y="${height - 4}" text-anchor="middle" class="hist-axis-title">Score(θ)</text>
        <text x="14" y="${padTop + plotH / 2}" text-anchor="middle" transform="rotate(-90 14 ${padTop + plotH / 2})" class="hist-axis-title">Count</text>
    </svg>`;
}

function renderBadgesHtml(seedReport: PerSeedReport): string {
    if (seedReport.isNonDegenerate || seedReport.failureReasons.length === 0) {
        return '';
    }

    return `<span class="tile-badges">${seedReport.failureReasons
        .map(
            (reason) =>
                `<span class="micro-badge badge-${reason}">${reasonBadgeCode(reason)}</span>`,
        )
        .join('')}</span>`;
}

function primaryFailureClass(seedReport: PerSeedReport): string {
    if (seedReport.isNonDegenerate) {
        return '';
    }

    const first = seedReport.failureReasons[0];

    return first === undefined ? 'tile-degenerate' : `tile-degenerate tile-${first}`;
}

function renderContactRow(
    entry: GrammarReportEntry,
    tileDataUris: ReadonlyMap<string, string>,
    emittedTileKeys: Set<string>,
    rowKey: string,
): string {
    const s = entry.summary;
    const perSeed = entry.perSeed ?? [];
    const lineageText = formatLineageLabel(entry.lineage);
    const weightSummary = summarizeWeights(entry.grammar);

    const tilesHtml = perSeed
        .map((seedReport, seedIndex) => {
            const key = tileKey(entry.fingerprint, seedReport.seed);
            const uri = tileDataUris.get(key) ?? '';

            emittedTileKeys.add(key);

            const tooltip = formatFailureTooltip(seedReport);

            return `<button type="button" class="tile-btn ${primaryFailureClass(seedReport)}" data-open-entry="${escapeHtml(rowKey)}" data-focus-seed="${seedIndex}" title="${escapeHtml(tooltip)}" aria-label="${escapeHtml(`${entry.id} ${seedReport.seed} ${seedReport.isNonDegenerate ? `score ${fmt(seedReport.sInt)}` : `degenerate ${seedReport.failureReasons.join(', ')}`}`)}">
                <img src="${uri}" data-tile-key="${escapeHtml(key)}" width="64" height="64" alt="${escapeHtml(`${entry.id} ${seedReport.seed}`)}" />
                ${renderBadgesHtml(seedReport)}
            </button>`;
        })
        .join('');

    const payloadId = `json-${rowKey}`;
    const copyPayload = JSON.stringify({
        version: 1,
        grammar: entry.grammar,
        space: entry.space,
    });

    const subtitle =
        entry.label && entry.label !== entry.id
            ? `<span class="row-label">${escapeHtml(entry.label)}</span>`
            : '';

    return `<article class="grammar-row">
        <div class="row-meta">
            <div class="row-head">
                <button type="button" class="row-title-btn" data-open-entry="${escapeHtml(rowKey)}">
                    <span class="row-id">${escapeHtml(entry.id)}</span>
                    ${subtitle}
                </button>
                <span class="origin-badge origin-${entry.lineage.source}">${escapeHtml(lineageText)}</span>
                <span class="space-badge">${escapeHtml(entry.space)}</span>
                <span class="copy">
                    <button type="button" class="btn-small copy-btn" command="--copy" commandfor="${escapeHtml(payloadId)}" aria-label="Copy JSON for ${escapeHtml(entry.id)}">Copy JSON</button>
                    <span class="copy-tip" role="status"></span>
                </span>
                <code id="${escapeHtml(payloadId)}" class="sr-only">${escapeHtml(copyPayload)}</code>
            </div>
            <dl class="metric-strip">
                <div><dt>Score</dt><dd>${fmt(s.score)}</dd></div>
                <div><dt>Q(θ)</dt><dd>${fmt(s.meanInterestingness)}</dd></div>
                <div><dt>S_comp</dt><dd>${fmt(s.meanComp)}</dd></div>
                <div><dt>S_color</dt><dd>${fmt(s.meanColorRichness)}</dd></div>
                <div><dt>S_grad</dt><dd>${fmt(s.meanGradScore)}</dd></div>
                <div><dt>g_bar</dt><dd>${fmt(s.meanGradient)}</dd></div>
                <div><dt>ND%</dt><dd>${pct(s.nonDegenerateRate)}</dd></div>
                <div><dt>D_seed</dt><dd>${fmt(s.seedDiversity)}</dd></div>
            </dl>
            <details class="weights-details">
                <summary>Weights: <code>${escapeHtml(weightSummary)}</code></summary>
                <div class="weights-table-wrap" data-weights-entry="${escapeHtml(rowKey)}"></div>
            </details>
        </div>
        <div class="tile-strip" role="region" aria-label="Evaluation seeds for ${escapeHtml(entry.id)}" tabindex="0">
            ${tilesHtml}
        </div>
    </article>`;
}

function renderPhase1Section(
    title: string,
    description: string,
    entries: readonly GrammarReportEntry[],
    prefix: string,
    tileDataUris: ReadonlyMap<string, string>,
    emittedTileKeys: Set<string>,
    entryKeyMap: Map<string, GrammarReportEntry>,
): string {
    if (entries.length === 0) {
        return '';
    }

    const rows = entries
        .map((entry, idx) => {
            const key = `${prefix}-${idx}`;

            entryKeyMap.set(key, entry);

            return renderContactRow(entry, tileDataUris, emittedTileKeys, key);
        })
        .join('');

    return `<div class="subsection">
        <h3>${escapeHtml(title)}</h3>
        <p class="subsection-note">${escapeHtml(description)}</p>
        <div class="contact-list">${rows}</div>
    </div>`;
}

function formatRange(range: DescriptorRange, digits: number): string {
    return `${range.min.toFixed(digits)}–${range.max.toFixed(digits)}`;
}

function renderMapElitesGrid(
    report: ExperimentReport,
    tileDataUris: ReadonlyMap<string, string>,
    emittedTileKeys: Set<string>,
    entryKeyMap: Map<string, GrammarReportEntry>,
): string {
    const schema = report.phase2.gridSchema;
    const cellMap = new Map<string, { readonly elite: ReportArchiveElite; readonly key: string }>();

    for (const [idx, elite] of report.phase2.elites.entries()) {
        const key = `elite-${idx}`;

        entryKeyMap.set(key, {
            id: elite.id,
            fingerprint: elite.fingerprint,
            lineage: elite.lineage,
            grammar: elite.grammar,
            space: elite.space,
            summary: elite.summary,
            perSeed: elite.perSeed,
        });
        cellMap.set(`${elite.colorBin},${elite.gradientBin}`, { elite, key });
    }

    const rowsHtml: string[] = [];

    // Display gradient bins from high (top) to low (bottom) like a Cartesian plot.
    for (let gBin = schema.size - 1; gBin >= 0; gBin--) {
        const gRange = schema.gradientBins[gBin];
        const gLabel =
            gRange === undefined
                ? `g${gBin}`
                : `<span class="axis-idx">g=${gBin}</span><span class="axis-range">${formatRange(gRange, 3)}</span>`;
        const cells: string[] = [`<div class="grid-y-label">${gLabel}</div>`];

        for (let cBin = 0; cBin < schema.size; cBin++) {
            const hit = cellMap.get(`${cBin},${gBin}`);

            if (hit === undefined) {
                cells.push(
                    `<div class="archive-cell archive-empty" aria-label="Empty cell (${cBin}, ${gBin})"><span class="empty-coord">(${cBin}, ${gBin})</span><span class="empty-label">empty</span></div>`,
                );
                continue;
            }

            const { elite, key } = hit;
            const s = elite.summary;
            const mosaicSeeds = pickMosaicSeeds(elite.perSeed, 4);
            const mosaicHtml = mosaicSeeds
                .map((seedReport) => {
                    const tk = tileKey(elite.fingerprint, seedReport.seed);
                    const uri = tileDataUris.get(tk) ?? '';

                    emittedTileKeys.add(tk);

                    return `<span class="mosaic-tile ${primaryFailureClass(seedReport)}"><img src="${uri}" data-tile-key="${escapeHtml(tk)}" width="64" height="64" alt="${escapeHtml(`${elite.id} ${seedReport.seed}`)}" />${renderBadgesHtml(seedReport)}</span>`;
                })
                .join('');

            let qualBadge = '';

            if (elite.beatsBaselines) {
                qualBadge =
                    '<span class="qual-badge qual-beats" title="Qualified (ND >= 80%, D_seed >= 0.12) and beats both default and best initial random">★ Q+</span>';
            } else if (elite.isQualified) {
                qualBadge =
                    '<span class="qual-badge qual-yes" title="Meets curation gate (ND >= 80%, D_seed >= 0.12)">Q</span>';
            }

            const classes = [
                'archive-cell',
                'archive-occupied',
                elite.isQualified ? 'is-qualified' : '',
                elite.beatsBaselines ? 'beats-baselines' : '',
            ]
                .filter(Boolean)
                .join(' ');

            cells.push(`<button type="button" class="${classes}" data-open-entry="${escapeHtml(key)}" aria-label="Open elite cell (${cBin}, ${gBin}), score ${fmt(s.score)}">
                <div class="cell-head">
                    <span class="cell-coord">(${cBin}, ${gBin})</span>
                    ${qualBadge}
                    <span class="origin-badge origin-${elite.lineage.source}">${escapeHtml(formatShortOrigin(elite.lineage))}</span>
                </div>
                <div class="mosaic-2x2">${mosaicHtml}</div>
                <div class="cell-metrics">
                    <span class="cell-score">${fmt(s.score)}</span>
                    <span>ND ${pct(s.nonDegenerateRate, 0)}</span>
                    <span>D ${fmt(s.seedDiversity, 2)}</span>
                </div>
            </button>`);
        }

        rowsHtml.push(cells.join(''));
    }

    const xLabels: string[] = [String.raw`<div class="grid-corner">g_bar \ S_color</div>`];

    for (let cBin = 0; cBin < schema.size; cBin++) {
        const cRange = schema.colorBins[cBin];
        const label =
            cRange === undefined
                ? `c${cBin}`
                : `<span class="axis-idx">c=${cBin}</span><span class="axis-range">${formatRange(cRange, 2)}</span>`;

        xLabels.push(`<div class="grid-x-label">${label}</div>`);
    }

    return `<div class="archive-grid-scroll" role="region" aria-label="5x5 MAP-Elites archive grid" tabindex="0">
        <div class="archive-grid" style="grid-template-columns: 88px repeat(${schema.size}, minmax(136px, 1fr))">
            ${rowsHtml.join('')}
            ${xLabels.join('')}
        </div>
    </div>`;
}

function renderElitesTable(report: ExperimentReport): string {
    const rows = report.phase2.elites
        .map((elite, idx) => {
            const s = elite.summary;
            let statusText = '—';
            let statusValue = 0;

            if (elite.beatsBaselines) {
                statusText = '★ Beats ref';
                statusValue = 2;
            } else if (elite.isQualified) {
                statusText = 'Qualified';
                statusValue = 1;
            }

            const coord = `(${elite.colorBin}, ${elite.gradientBin})`;

            return `<tr data-open-entry="elite-${idx}" class="sortable-row">
                <td data-value="${elite.colorBin * 10 + elite.gradientBin}"><code>${coord}</code></td>
                <td data-value="${escapeHtml(elite.id)}"><code>${escapeHtml(elite.id)}</code></td>
                <td data-value="${escapeHtml(formatLineageLabel(elite.lineage))}"><span class="origin-badge origin-${elite.lineage.source}">${escapeHtml(formatShortOrigin(elite.lineage))}</span></td>
                <td data-value="${statusValue}">${escapeHtml(statusText)}</td>
                <td data-value="${s.score}" class="num">${fmt(s.score)}</td>
                <td data-value="${s.meanInterestingness}" class="num">${fmt(s.meanInterestingness)}</td>
                <td data-value="${s.meanComp}" class="num">${fmt(s.meanComp)}</td>
                <td data-value="${s.meanColorRichness}" class="num">${fmt(s.meanColorRichness)}</td>
                <td data-value="${s.meanGradScore}" class="num">${fmt(s.meanGradScore)}</td>
                <td data-value="${s.meanGradient}" class="num">${fmt(s.meanGradient)}</td>
                <td data-value="${s.nonDegenerateRate}" class="num">${pct(s.nonDegenerateRate)}</td>
                <td data-value="${s.seedDiversity}" class="num">${fmt(s.seedDiversity)}</td>
                <td><button type="button" class="btn-small" data-open-entry="elite-${idx}">Inspect</button></td>
            </tr>`;
        })
        .join('');

    return `<div class="table-wrap" role="region" aria-labelledby="elites-table-caption" tabindex="0">
        <table id="elites-table" class="data-table sortable-table">
            <caption id="elites-table-caption">Archive elites (click any column header to sort, or click a row to inspect)</caption>
            <thead>
                <tr>
                    <th scope="col" data-type="number"><button type="button" commandfor="elites-table" command="--sort" aria-description="Sortable">Cell (c, g)<span class="sort-ind" aria-hidden="true"></span></button></th>
                    <th scope="col" data-type="text"><button type="button" commandfor="elites-table" command="--sort" aria-description="Sortable">Id<span class="sort-ind" aria-hidden="true"></span></button></th>
                    <th scope="col" data-type="text"><button type="button" commandfor="elites-table" command="--sort" aria-description="Sortable">Origin<span class="sort-ind" aria-hidden="true"></span></button></th>
                    <th scope="col" data-type="number"><button type="button" commandfor="elites-table" command="--sort" aria-description="Sortable">Gate<span class="sort-ind" aria-hidden="true"></span></button></th>
                    <th scope="col" data-type="number" aria-sort="descending"><button type="button" commandfor="elites-table" command="--sort" aria-description="Sortable">Score(θ)<span class="sort-ind" aria-hidden="true"></span></button></th>
                    <th scope="col" data-type="number"><button type="button" commandfor="elites-table" command="--sort" aria-description="Sortable">Q(θ)<span class="sort-ind" aria-hidden="true"></span></button></th>
                    <th scope="col" data-type="number"><button type="button" commandfor="elites-table" command="--sort" aria-description="Sortable">S_comp<span class="sort-ind" aria-hidden="true"></span></button></th>
                    <th scope="col" data-type="number"><button type="button" commandfor="elites-table" command="--sort" aria-description="Sortable">S_color<span class="sort-ind" aria-hidden="true"></span></button></th>
                    <th scope="col" data-type="number"><button type="button" commandfor="elites-table" command="--sort" aria-description="Sortable">S_grad<span class="sort-ind" aria-hidden="true"></span></button></th>
                    <th scope="col" data-type="number"><button type="button" commandfor="elites-table" command="--sort" aria-description="Sortable">g_bar<span class="sort-ind" aria-hidden="true"></span></button></th>
                    <th scope="col" data-type="number"><button type="button" commandfor="elites-table" command="--sort" aria-description="Sortable">ND%<span class="sort-ind" aria-hidden="true"></span></button></th>
                    <th scope="col" data-type="number"><button type="button" commandfor="elites-table" command="--sort" aria-description="Sortable">D_seed<span class="sort-ind" aria-hidden="true"></span></button></th>
                    <th scope="col">Action</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
        <div id="elites-table-status" class="sr-only" role="status"></div>
    </div>`;
}

function buildEmbeddedClientData(
    report: ExperimentReport,
    entryKeyMap: ReadonlyMap<string, GrammarReportEntry>,
    tileDataUris: ReadonlyMap<string, string>,
    emittedTileKeys: ReadonlySet<string>,
) {
    const entries: Record<
        string,
        {
            readonly id: string;
            readonly label?: string;
            readonly description?: string;
            readonly fingerprint: string;
            readonly lineageLabel: string;
            readonly lineageSource: CandidateLineage['source'];
            readonly cellLabel?: string;
            readonly isQualified?: boolean;
            readonly beatsBaselines?: boolean;
            readonly space: ColorSpaceId;
            readonly grammar: Grammar;
            readonly summary: GrammarScoreSummary;
            readonly perSeed: readonly PerSeedReport[];
        }
    > = {};

    const eliteMetaById = new Map<string, ReportArchiveElite>();

    for (const elite of report.phase2.elites) {
        eliteMetaById.set(elite.id, elite);
    }

    for (const [key, entry] of entryKeyMap.entries()) {
        const eliteMeta = key.startsWith('elite-') ? eliteMetaById.get(entry.id) : undefined;
        const cRange =
            eliteMeta === undefined
                ? undefined
                : report.phase2.gridSchema.colorBins[eliteMeta.colorBin];
        const gRange =
            eliteMeta === undefined
                ? undefined
                : report.phase2.gridSchema.gradientBins[eliteMeta.gradientBin];
        const cellLabel =
            eliteMeta === undefined
                ? undefined
                : `(${eliteMeta.colorBin}, ${eliteMeta.gradientBin})${
                      cRange && gRange
                          ? ` — S_color ${formatRange(cRange, 2)}, g_bar ${formatRange(gRange, 3)}`
                          : ''
                  }`;

        entries[key] = {
            id: entry.id,
            ...(entry.label === undefined ? {} : { label: entry.label }),
            ...(entry.description === undefined ? {} : { description: entry.description }),
            fingerprint: entry.fingerprint,
            lineageLabel: formatLineageLabel(entry.lineage),
            lineageSource: entry.lineage.source,
            ...(cellLabel === undefined ? {} : { cellLabel }),
            ...(eliteMeta === undefined
                ? {}
                : {
                      isQualified: eliteMeta.isQualified,
                      beatsBaselines: eliteMeta.beatsBaselines,
                  }),
            space: entry.space,
            grammar: entry.grammar,
            summary: entry.summary,
            perSeed: entry.perSeed ?? [],
        };
    }

    // Store only tiles not already rendered in the initial DOM to avoid duplicating base64 PNGs.
    const extraTiles: Record<string, string> = {};

    for (const [tk, uri] of tileDataUris.entries()) {
        if (!emittedTileKeys.has(tk)) {
            extraTiles[tk] = uri;
        }
    }

    return {
        thresholds: report.thresholds,
        entries,
        extraTiles,
    };
}

/** Generate a single-file, self-contained HTML report with inline data-URI PNG tiles. */
export function buildHtmlReport(
    report: ExperimentReport,
    tileDataUris: ReadonlyMap<string, string>,
): string {
    const sep = report.phase1.separability;
    const p2 = report.phase2.metrics;
    const th = report.thresholds;
    const emittedTileKeys = new Set<string>();
    const entryKeyMap = new Map<string, GrammarReportEntry>();

    const presetsSection = renderPhase1Section(
        `Active GRAMMAR_PRESETS (${report.phase1.presets.length})`,
        'Dynamic registry loaded from @repo/randomart-core/grammar, evaluated with each preset suggested color space.',
        report.phase1.presets,
        'preset',
        tileDataUris,
        emittedTileKeys,
        entryKeyMap,
    );

    const referencesSection = renderPhase1Section(
        `External reference grammars (${report.phase1.references.length})`,
        'Optional reference grammars supplied via --refs for cross-run comparisons.',
        report.phase1.references,
        'ref',
        tileDataUris,
        emittedTileKeys,
        entryKeyMap,
    );

    const top5Section = renderPhase1Section(
        'Top 5 random grammars',
        `Highest-scoring initial random grammars (out of ${sep.count}).`,
        report.phase1.top5,
        'top',
        tileDataUris,
        emittedTileKeys,
        entryKeyMap,
    );

    const median5Section = renderPhase1Section(
        'Median 5 random grammars',
        'Five grammars centered around the median score.',
        report.phase1.median5,
        'med',
        tileDataUris,
        emittedTileKeys,
        entryKeyMap,
    );

    const bottom5Section = renderPhase1Section(
        'Bottom 5 random grammars',
        'Lowest-scoring initial random grammars.',
        report.phase1.bottom5,
        'bot',
        tileDataUris,
        emittedTileKeys,
        entryKeyMap,
    );

    const archiveGridHtml = renderMapElitesGrid(report, tileDataUris, emittedTileKeys, entryKeyMap);
    const elitesTableHtml = renderElitesTable(report);
    const clientData = buildEmbeddedClientData(report, entryKeyMap, tileDataUris, emittedTileKeys);
    const sp = report.scoringParams;

    const refRowCount =
        report.phase1.references.length > 0 ? ` + ${report.phase1.references.length} refs` : '';

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<title>RandomArt Report — ${escapeHtml(report.runId)}</title>
<style>
:root {
  color-scheme: light dark;
  --bg: light-dark(#f6f7f9, #0e1014);
  --surface: light-dark(#ffffff, #151820);
  --surface-2: light-dark(#eef0f4, #1d212b);
  --border: light-dark(#d5dae3, #2b3140);
  --text: light-dark(#171a21, #e8ecf4);
  --muted: light-dark(#525b6d, #9aa4b8);
  --accent: light-dark(#2457c5, #6fa3ff);
  --pass-bg: light-dark(#e3f5ea, #123322);
  --pass-fg: light-dark(#0f6a37, #6fe09a);
  --fail-bg: light-dark(#fce8e6, #3b1716);
  --fail-fg: light-dark(#b3261e, #ff8a80);
  --nan: #ff2d55;
  --clip: #f97316;
  --std: #64748b;
  --rng: #eab308;
  --qual: #22c55e;
  --beats: #a855f7;
  --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --sans: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
  scrollbar-color: light-dark(#94a0b8, #4b556b) light-dark(#eef0f4, #151820);
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: var(--sans);
  font-size: 14px;
  line-height: 1.45;
  background: var(--bg);
  color: var(--text);
}
code, pre, .num, .metric-strip dd, .cell-metrics, .axis-range {
  font-family: var(--mono);
  font-variant-numeric: tabular-nums;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.page {
  max-width: 1480px;
  margin: 0 auto;
  padding: 20px 24px 64px;
}
.top-header {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  justify-content: space-between;
  align-items: flex-start;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 18px 20px;
  margin-bottom: 18px;
}
.top-header h1 {
  margin: 0 0 6px;
  font-size: 20px;
  font-weight: 650;
}
.header-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  color: var(--muted);
  font-size: 12.5px;
}
.header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.03em;
}
.status-pass { background: var(--pass-bg); color: var(--pass-fg); }
.status-fail { background: var(--fail-bg); color: var(--fail-fg); }
.toggle-btn, .btn-small {
  appearance: none;
  border: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text);
  border-radius: 6px;
  padding: 5px 10px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  min-block-size: 28px;
}
.toggle-btn:hover, .btn-small:hover { border-color: var(--accent); }
.toggle-btn[aria-pressed="true"] {
  border-color: var(--accent);
  color: var(--accent);
}
.params-details {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px 14px;
  margin-bottom: 20px;
  font-size: 12.5px;
}
.params-details summary { cursor: pointer; font-weight: 600; }
.params-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 8px 18px;
  margin-top: 10px;
  color: var(--muted);
}
section.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 18px 20px;
  margin-bottom: 20px;
}
section.card > h2 {
  margin: 0 0 12px;
  font-size: 17px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.subsection { margin-top: 22px; }
.subsection h3 { margin: 0 0 4px; font-size: 15px; }
.subsection-note { margin: 0 0 10px; color: var(--muted); font-size: 12.5px; }
.summary-layout {
  display: grid;
  grid-template-columns: minmax(320px, 1fr) minmax(380px, 1.4fr);
  gap: 18px;
  align-items: start;
}
@media (max-width: 980px) {
  .summary-layout { grid-template-columns: 1fr; }
}
.table-wrap { overflow-x: auto; }
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}
.data-table caption {
  text-align: left;
  color: var(--muted);
  font-size: 12px;
  margin-bottom: 6px;
}
.data-table th, .data-table td {
  border-bottom: 1px solid var(--border);
  padding: 7px 9px;
  text-align: left;
  white-space: nowrap;
}
.data-table th {
  font-weight: 600;
  color: var(--muted);
  background: var(--surface-2);
}
.data-table th:has(> button) { padding: 0; }
.data-table th > button {
  appearance: none;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 600;
  padding: 7px 9px;
  inline-size: 100%;
  min-block-size: 28px;
  text-align: left;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.data-table th > button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.sort-ind::after { content: '↕'; opacity: 0.35; font-size: 11px; }
th[aria-sort="ascending"] .sort-ind::after { content: '↑'; opacity: 1; color: var(--accent); }
th[aria-sort="descending"] .sort-ind::after { content: '↓'; opacity: 1; color: var(--accent); }
.data-table .num { text-align: right; }
.sortable-row { cursor: pointer; }
.sortable-row:hover { background: var(--surface-2); }
.histogram {
  width: 100%;
  height: auto;
  display: block;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 8px;
}
.hist-bg { fill: transparent; }
.hist-bar { fill: var(--accent); opacity: 0.78; }
.hist-bar:hover { opacity: 1; }
.hist-axis { stroke: var(--border); stroke-width: 1; }
.hist-tick, .hist-axis-title { fill: var(--muted); font-size: 11px; font-family: var(--mono); }
.hist-mk-label { font-size: 10.5px; font-family: var(--mono); font-weight: 600; }
.mk-iqr line { stroke: var(--muted); }
.mk-iqr text { fill: var(--muted); }
.mk-med line { stroke: #f59e0b; }
.mk-med text { fill: #f59e0b; }
.mk-top line { stroke: var(--pass-fg); }
.mk-top text { fill: var(--pass-fg); }
.mk-def line { stroke: #a855f7; }
.mk-def text { fill: #a855f7; }

.legend-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 12px;
  color: var(--muted);
  margin: 10px 0 4px;
}
.legend-item { display: inline-flex; align-items: center; gap: 5px; }
.contact-list { display: flex; flex-direction: column; gap: 10px; }
.grammar-row {
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface-2);
  padding: 10px 12px;
}
.row-meta { margin-bottom: 8px; }
.row-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.row-title-btn {
  appearance: none;
  border: 0;
  background: transparent;
  padding: 0;
  color: var(--text);
  cursor: pointer;
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  font-size: 13.5px;
}
.row-title-btn:hover .row-id { text-decoration: underline; color: var(--accent); }
.row-id { font-family: var(--mono); font-weight: 700; }
.row-label { color: var(--muted); font-weight: 500; }
.origin-badge, .space-badge, .qual-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-family: var(--mono);
  font-weight: 600;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--muted);
}
.origin-preset { color: #a855f7; border-color: color-mix(in srgb, #a855f7 45%, transparent); }
.origin-ref { color: #0ea5e9; border-color: color-mix(in srgb, #0ea5e9 45%, transparent); }
.origin-mutation { color: var(--pass-fg); border-color: color-mix(in srgb, var(--pass-fg) 45%, transparent); }
.qual-yes { color: var(--qual); border-color: var(--qual); background: color-mix(in srgb, var(--qual) 14%, transparent); }
.qual-beats { color: var(--beats); border-color: var(--beats); background: color-mix(in srgb, var(--beats) 16%, transparent); }
.metric-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin: 0 0 6px;
}
.metric-strip > div { display: inline-flex; gap: 4px; align-items: baseline; font-size: 12px; }
.metric-strip dt { color: var(--muted); }
.metric-strip dd { margin: 0; font-weight: 600; }
.weights-details { font-size: 12px; color: var(--muted); }
.weights-details summary { cursor: pointer; }
.weights-table-wrap { margin-top: 6px; }
.tile-strip {
  display: flex;
  gap: 5px;
  overflow-x: auto;
  padding-bottom: 4px;
}
.tile-btn, .mosaic-tile {
  position: relative;
  display: inline-block;
  flex: none;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 4px;
  background: #121216;
  overflow: hidden;
  line-height: 0;
}
.tile-btn { cursor: pointer; }
.tile-btn:hover, .tile-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.tile-btn img, .mosaic-tile img {
  display: block;
  width: 64px;
  height: 64px;
  image-rendering: pixelated;
}
.tile-degenerate { border-color: var(--std); }
.tile-non-finite { border-color: var(--nan); }
.tile-clipped { border-color: var(--clip); }
.tile-low-std { border-color: var(--std); }
.tile-low-range { border-color: var(--rng); }
.tile-badges {
  position: absolute;
  inset-block-start: 2px;
  inset-inline-start: 2px;
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  pointer-events: none;
}
.micro-badge {
  display: inline-block;
  padding: 1px 3px;
  border-radius: 3px;
  font-size: 9px;
  font-family: var(--mono);
  font-weight: 800;
  line-height: 1.1;
  color: #fff;
  letter-spacing: 0.02em;
}
.badge-non-finite { background: var(--nan); }
.badge-clipped { background: var(--clip); color: #111; }
.badge-low-std { background: var(--std); }
.badge-low-range { background: var(--rng); color: #111; }
body.hide-overlays .tile-badges { display: none; }
body.hide-overlays .tile-degenerate { border-color: transparent; }

.copy { position: relative; display: inline-flex; align-items: center; }
.copy-tip {
  position: absolute;
  inset-inline-start: calc(100% + 6px);
  font-size: 11px;
  font-weight: 600;
  color: var(--pass-fg);
  opacity: 0;
  pointer-events: none;
  white-space: nowrap;
  transition: opacity 0.15s;
}
.copy-btn[data-copied] + .copy-tip,
.copy-btn[data-failed] + .copy-tip { opacity: 1; }
.copy-btn[data-failed] + .copy-tip { color: var(--fail-fg); }

.archive-grid-scroll { overflow-x: auto; padding-bottom: 6px; margin-bottom: 18px; }
.archive-grid { display: grid; gap: 8px; align-items: stretch; }
.grid-y-label, .grid-x-label, .grid-corner {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  font-size: 11.5px;
  color: var(--muted);
  padding: 4px;
}
.axis-idx { font-weight: 700; color: var(--text); }
.axis-range { font-size: 11px; }
.archive-cell {
  border-radius: 8px;
  border: 1px solid var(--border);
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.archive-empty {
  border-style: dashed;
  background: transparent;
  color: var(--muted);
  justify-content: center;
  align-items: center;
  min-height: 158px;
  font-size: 11.5px;
}
.archive-occupied {
  appearance: none;
  text-align: left;
  background: var(--surface-2);
  color: var(--text);
  cursor: pointer;
}
.archive-occupied:hover, .archive-occupied:focus-visible { border-color: var(--accent); outline: none; }
.archive-occupied.is-qualified { border-color: color-mix(in srgb, var(--qual) 65%, var(--border)); }
.archive-occupied.beats-baselines {
  border-color: var(--beats);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--beats) 40%, transparent);
}
.cell-head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; font-size: 11px; }
.cell-coord { font-family: var(--mono); font-weight: 700; margin-inline-end: auto; }
.mosaic-2x2 {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 2px;
  background: #121216;
  border-radius: 4px;
  overflow: hidden;
}
.mosaic-tile { width: 100%; aspect-ratio: 1; }
.mosaic-tile img { width: 100%; height: 100%; object-fit: cover; }
.cell-metrics {
  display: flex;
  justify-content: space-between;
  gap: 4px;
  font-size: 11px;
  color: var(--muted);
}
.cell-score { color: var(--text); font-weight: 700; }

dialog#detail-drawer {
  margin: 0 0 0 auto;
  width: min(760px, 96vw);
  max-width: 100vw;
  height: 100dvh;
  max-height: 100dvh;
  border: 0;
  border-inline-start: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  padding: 0;
  box-shadow: -8px 0 32px rgba(0, 0, 0, 0.35);
}
dialog#detail-drawer[open] { display: flex; flex-direction: column; }
dialog#detail-drawer:modal { overscroll-behavior: contain; }
dialog#detail-drawer::backdrop {
  background: rgba(0, 0, 0, 0.55);
  overflow: hidden;
  overscroll-behavior: contain;
}
.drawer-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-2);
}
.drawer-header h1 { margin: 0 0 4px; font-size: 17px; font-family: var(--mono); }
.drawer-body {
  padding: 16px 20px 32px;
  overflow-y: auto;
  flex: 1;
}
.drawer-tiles-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
  gap: 10px;
  margin-top: 10px;
}
.drawer-seed-card {
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 8px;
  background: var(--surface-2);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.drawer-seed-card.is-focused { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
.drawer-seed-img-wrap {
  position: relative;
  border: 2px solid transparent;
  border-radius: 4px;
  overflow: hidden;
  background: #121216;
  aspect-ratio: 1;
}
.drawer-seed-img-wrap img { width: 100%; height: 100%; display: block; image-rendering: pixelated; }
.drawer-seed-stats { font-size: 11px; color: var(--muted); font-family: var(--mono); line-height: 1.35; }
.weights-chip-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(105px, 1fr));
  gap: 6px;
  margin-top: 8px;
}
.weight-chip {
  display: flex;
  justify-content: space-between;
  padding: 4px 8px;
  border-radius: 5px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  font-family: var(--mono);
  font-size: 12px;
}
.decision-list { margin: 0; padding-inline-start: 18px; display: flex; flex-direction: column; gap: 6px; }
</style>
</head>
<body>
<main class="page">
  <header class="top-header">
    <div>
      <h1>RandomArt Experiment Report</h1>
      <div class="header-meta">
        <span>Run: <code>${escapeHtml(report.runId)}</code></span>
        <span>Lineage: <code>${escapeHtml(report.lineageId)}</code></span>
        <span>Created: <code>${escapeHtml(report.createdAt)}</code></span>
        <span>Duration: <code>${(report.durationMs / 1000).toFixed(1)}s</code></span>
        <span>Scoring: <code>${escapeHtml(report.scoringVersion)}</code></span>
        <span>Space: <code>${escapeHtml(report.structuralParams.space)}</code></span>
      </div>
    </div>
    <div class="header-actions">
      <span>Phase 1 ${passBadge(sep.passed)}</span>
      <span>Phase 2 ${passBadge(p2.passed)}</span>
      <button type="button" id="toggle-overlays" class="toggle-btn" aria-pressed="true">Overlays: ON</button>
    </div>
  </header>

  <details class="params-details">
    <summary>Configuration, scoring parameters &amp; evaluation seeds</summary>
    <div class="params-grid">
      <div><strong>Structural pins</strong><br /><code>minDepth=${report.structuralParams.minDepth}, maxDepth=${report.structuralParams.maxDepth}, maxNodes=${report.structuralParams.maxNodes}, shareDepth=${report.structuralParams.shareDepth}</code></div>
      <div><strong>Global seeds</strong><br /><code>init=${escapeHtml(report.globalSeeds.init)}<br />mutation=${escapeHtml(report.globalSeeds.mutation)}<br />rngMode=${escapeHtml(report.globalSeeds.rngMode)}</code></div>
      <div><strong>Scoring formula</strong><br /><code>S_comp center=${sp['deflateCenter']} σ=${sp['deflateSigma']}<br />S_grad center=${sp['gradientCenter']} σ=${sp['gradientSigma']}<br />D_seed target=${sp['diversityTarget']}</code></div>
      <div><strong>Non-degenerate gate</strong><br /><code>CLIP &gt;= ${pct(th.maxClippedRatio, 0)} (ch ≤ ${sp['clipLow']} or ≥ ${sp['clipHigh']})<br />STD σ_L &lt; ${th.minLuminanceStd}<br />RNG P95−P5 &lt; ${th.minLuminanceIqr90}</code></div>
      <div><strong>Render config</strong><br /><code>${escapeHtml(report.renderConfigVersion)} (${sp['imageSize']}×${sp['imageSize']} → ${sp['thumbnailSize']}×${sp['thumbnailSize']})</code></div>
      <div><strong>Evaluation seeds (M=${report.globalSeeds.evaluationSeeds.length})</strong><br /><code>${escapeHtml(report.globalSeeds.evaluationSeeds.join(', '))}</code></div>
    </div>
  </details>

  <section class="card">
    <h2>Phase 1 — Separability (${sep.count} random grammars + ${report.phase1.presets.length} presets${refRowCount}) ${passBadge(sep.passed)}</h2>
    <div class="summary-layout">
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Metric</th><th class="num">Value</th><th>Threshold</th><th>Status</th></tr></thead>
          <tbody>
            <tr><td>Top 10% mean Score</td><td class="num">${fmt(sep.top10Mean)}</td><td>—</td><td>—</td></tr>
            <tr><td>Global median Score</td><td class="num">${fmt(sep.median)}</td><td>—</td><td>—</td></tr>
            <tr><td>Top 10% − Median</td><td class="num">${fmt(sep.top10MinusMedian)}</td><td>≥ +${th.minTop10Margin.toFixed(2)} (or ≥ ${th.minTop10Ratio.toFixed(1)}×)</td><td>${passBadge(sep.top10Passed)}</td></tr>
            <tr><td>Top 10% / Median ratio</td><td class="num">${Number.isFinite(sep.top10ToMedianRatio) ? `${sep.top10ToMedianRatio.toFixed(2)}×` : 'Inf'}</td><td>≥ ${th.minTop10Ratio.toFixed(2)}× (or ≥ +${th.minTop10Margin.toFixed(2)})</td><td>${passBadge(sep.top10Passed)}</td></tr>
            <tr><td>IQR (P75 − P25)</td><td class="num">${fmt(sep.iqr)}</td><td>&gt; ${th.minIqr.toFixed(2)}</td><td>${passBadge(sep.iqrPassed)}</td></tr>
            <tr><td>Min / Max Score</td><td class="num">${fmt(sep.min)} / ${fmt(sep.max)}</td><td>—</td><td>—</td></tr>
          </tbody>
        </table>
      </div>
      ${renderScoreHistogramSvg(report)}
    </div>

    <div class="legend-bar">
      <span class="legend-item"><span class="micro-badge badge-non-finite">NaN</span> Non-finite channel</span>
      <span class="legend-item"><span class="micro-badge badge-clipped">CLIP</span> Clipped pixels ≥ ${pct(th.maxClippedRatio, 0)}</span>
      <span class="legend-item"><span class="micro-badge badge-low-std">STD</span> σ_L &lt; ${th.minLuminanceStd}</span>
      <span class="legend-item"><span class="micro-badge badge-low-range">RNG</span> P95−P5 &lt; ${th.minLuminanceIqr90}</span>
      <span class="legend-item">Click any tile or row title to open the detail drawer.</span>
    </div>

    ${presetsSection}
    ${referencesSection}
    ${top5Section}
    ${median5Section}
    ${bottom5Section}
  </section>

  <section class="card">
    <h2>Phase 2 — MAP-Elites Archive (5×5, 100 init + 300 mutations) ${passBadge(p2.passed)}</h2>
    <div class="table-wrap" style="margin-bottom: 16px;">
      <table class="data-table">
        <thead><tr><th>Metric</th><th class="num">Value</th><th>Threshold</th><th>Status</th></tr></thead>
        <tbody>
          <tr><td>Covered cells</td><td class="num">${p2.coveredCellCount} / ${p2.totalCellCount} (${pct(p2.coveredCellCount / p2.totalCellCount, 0)})</td><td>≥ ${th.minCoveredCellCount} / ${p2.totalCellCount} (${pct(th.minCoveredCellCount / p2.totalCellCount, 0)})</td><td>${passBadge(p2.coveredCellCount >= th.minCoveredCellCount)}</td></tr>
          <tr><td>default preset Score</td><td class="num">${fmt(p2.defaultPresetScore)}</td><td>—</td><td>—</td></tr>
          <tr><td>Best initial random Score</td><td class="num">${fmt(p2.bestInitialRandomScore)}</td><td>—</td><td>—</td></tr>
          <tr><td>Qualified elites (ND ≥ ${pct(th.minNonDegenerateRate, 0)}, D_seed ≥ ${th.minSeedDiversity.toFixed(2)})</td><td class="num">${p2.qualifiedCount}</td><td>—</td><td>—</td></tr>
          <tr><td>Qualified elites beating both baselines</td><td class="num">${p2.qualifiedBeatingCellCount}</td><td>≥ ${th.minQualifiedBeatingCellCount}</td><td>${passBadge(p2.qualifiedBeatingCellCount >= th.minQualifiedBeatingCellCount)}</td></tr>
        </tbody>
      </table>
    </div>
    <h3>5×5 (S_color, g_bar) archive grid</h3>
    <p class="subsection-note">Each occupied card displays a 2×2 mosaic of up to 4 representative seeds (preferring non-degenerate seeds). Empty cells stay visible in place. <code>Q</code> = meets curation gate; <code>★ Q+</code> = qualified and beats both <code>default</code> and best initial random.</p>
    ${archiveGridHtml}
    <h3>Ranked elites table</h3>
    ${elitesTableHtml}
  </section>

  <section class="card">
    <h2>Decision note (Go / No-Go)</h2>
    <ul class="decision-list">
      <li><strong>Signal prerequisite (separability)</strong>: ${escapeHtml(report.decisionNote.signalPrerequisite)} (top 10% mean ${fmt(sep.top10Mean)} vs median ${fmt(sep.median)}, IQR ${fmt(sep.iqr)}).</li>
      <li><strong>Non-neural QD baseline sufficiency</strong>: ${escapeHtml(report.decisionNote.qdBaselineSufficiency)} (${p2.coveredCellCount}/${p2.totalCellCount} cells covered, ${p2.qualifiedBeatingCellCount} qualified elites beating both <code>default</code> and best initial random).</li>
      <li><strong>Utility triggers</strong>: ${escapeHtml(report.decisionNote.utilityTriggers)}</li>
      <li><strong>Recommendation</strong>: ${escapeHtml(report.decisionNote.recommendation)}</li>
    </ul>
  </section>
</main>

<dialog id="detail-drawer" closedby="any" aria-labelledby="drawer-title">
  <div class="drawer-header">
    <div>
      <h1 id="drawer-title">Details</h1>
      <div id="drawer-subtitle" class="header-meta"></div>
    </div>
    <form method="dialog">
      <button type="submit" class="btn-small" autofocus>Close</button>
    </form>
  </div>
  <div id="drawer-body" class="drawer-body"></div>
</dialog>

<script id="report-data" type="application/json">${escapeJsonForScript(clientData)}</script>
<script>
(() => {
  const dataEl = document.getElementById('report-data');
  const DATA = JSON.parse(dataEl.textContent);
  const domTileCache = new Map();
  for (const img of document.querySelectorAll('img[data-tile-key]')) {
    const k = img.getAttribute('data-tile-key');
    if (k && !domTileCache.has(k)) domTileCache.set(k, img.getAttribute('src'));
  }
  function tileUri(fingerprint, seed) {
    const key = fingerprint + '::' + seed;
    return domTileCache.get(key) ?? DATA.extraTiles[key] ?? '';
  }

  function escapeText(value) {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }
  function fmt(v, d = 4) { return Number.isFinite(v) ? v.toFixed(d) : 'Inf'; }
  function pct(v, d = 1) { return (v * 100).toFixed(d) + '%'; }
  function reasonCode(r) {
    return r === 'non-finite' ? 'NaN' : r === 'clipped' ? 'CLIP' : r === 'low-std' ? 'STD' : 'RNG';
  }
  function renderWeightsHtml(grammar, sortMode) {
    const entries = Object.entries(grammar.weights).filter(([, v]) => v > 0);
    if (sortMode === 'name') {
      entries.sort(([a], [b]) => a.localeCompare(b));
    } else {
      entries.sort(([a, va], [b, vb]) => vb - va || a.localeCompare(b));
    }
    return '<div class="weights-chip-grid">' + entries.map(([name, val]) =>
      '<div class="weight-chip"><span>' + escapeText(name) + '</span><strong>' + val + '</strong></div>'
    ).join('') + '</div>';
  }

  // Hydrate inline expandable weights on Phase 1 rows
  function mountInlineWeights(host, entry, sortMode) {
    host.innerHTML =
      '<div style="display:flex;gap:6px;margin:4px 0 6px">'
      + '<button type="button" class="btn-small" data-inline-w="weight">By weight</button>'
      + '<button type="button" class="btn-small" data-inline-w="name">By name</button>'
      + '</div>'
      + renderWeightsHtml(entry.grammar, sortMode);
    for (const btn of host.querySelectorAll('[data-inline-w]')) {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        mountInlineWeights(host, entry, btn.getAttribute('data-inline-w') || 'weight');
      });
    }
  }
  for (const host of document.querySelectorAll('[data-weights-entry]')) {
    const entry = DATA.entries[host.getAttribute('data-weights-entry')];
    if (entry) mountInlineWeights(host, entry, 'weight');
  }

  // Toggle overlays
  const overlayBtn = document.getElementById('toggle-overlays');
  overlayBtn?.addEventListener('click', () => {
    const hidden = document.body.classList.toggle('hide-overlays');
    overlayBtn.setAttribute('aria-pressed', String(!hidden));
    overlayBtn.textContent = hidden ? 'Overlays: OFF' : 'Overlays: ON';
  });

  // Copy helper (works over file:// with fallback)
  let lastMessage = '';
  const timers = new WeakMap();
  function legacyCopy(text) {
    const prev = document.activeElement;
    const field = Object.assign(document.createElement('textarea'), { value: text });
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(field);
    field.select();
    try { return document.execCommand('copy'); }
    finally { field.remove(); prev?.focus({ preventScroll: true }); }
  }
  function reportCopy(button, ok) {
    const tip = button.nextElementSibling;
    clearTimeout(timers.get(button));
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');
    let message = ok ? 'Copied' : 'Copy failed';
    if (message === lastMessage) message += '\u00A0';
    lastMessage = message;
    if (tip) tip.textContent = '';
    void button.offsetWidth;
    button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
    requestAnimationFrame(() => { if (tip) tip.textContent = message; });
    timers.set(button, setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      if (tip) tip.textContent = '';
    }, 1800));
  }
  async function copyTarget(button, target) {
    const text = target.matches('input, textarea') ? target.value : target.textContent.trim();
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else if (!legacyCopy(text)) {
        throw new Error('Copy failed');
      }
      reportCopy(button, true);
    } catch {
      reportCopy(button, legacyCopy(text));
    }
  }
  document.addEventListener('command', (event) => {
    if (event.command === '--copy') copyTarget(event.source, event.target);
  }, true);
  if (!('CommandEvent' in window)) {
    document.addEventListener('click', (event) => {
      if (event.defaultPrevented) return;
      const btn = event.target.closest('button[command="--copy"]');
      if (!btn) return;
      const target = document.getElementById(btn.getAttribute('commandfor'));
      if (target) copyTarget(btn, target);
    });
  }

  // Sortable table
  const table = document.getElementById('elites-table');
  const tbody = table?.tBodies[0];
  const tableStatus = document.getElementById('elites-table-status');
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  function sortBy(button) {
    const th = button.closest('th');
    if (!table || !tbody || !th) return;
    const direction = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
    for (const h of table.tHead.rows[0].cells) h.removeAttribute('aria-sort');
    th.setAttribute('aria-sort', direction);
    const idx = th.cellIndex;
    const type = th.dataset.type;
    const factor = direction === 'ascending' ? 1 : -1;
    const valueOf = (row) => row.cells[idx].dataset.value ?? row.cells[idx].textContent.trim();
    const rows = [...tbody.rows].sort((a, b) =>
      factor * (type === 'number' ? Number(valueOf(a)) - Number(valueOf(b)) : collator.compare(valueOf(a), valueOf(b)))
    );
    for (const row of rows) {
      if ('moveBefore' in tbody) tbody.moveBefore(row, null);
      else tbody.append(row);
    }
    if (tableStatus) {
      tableStatus.textContent = 'Sorted by ' + button.textContent.trim() + ', ' + direction + ', ' + rows.length + ' rows';
    }
  }
  if (table) {
    table.addEventListener('command', (event) => {
      if (event.command === '--sort') sortBy(event.source);
    });
    if (!('CommandEvent' in window)) {
      for (const btn of table.tHead.querySelectorAll('button[command="--sort"]')) {
        btn.addEventListener('click', () => sortBy(btn));
      }
    }
  }

  // Detail drawer (<dialog closedby="any">)
  const drawer = document.getElementById('detail-drawer');
  const drawerTitle = document.getElementById('drawer-title');
  const drawerSubtitle = document.getElementById('drawer-subtitle');
  const drawerBody = document.getElementById('drawer-body');

  if (drawer && !('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dlg) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    drawer.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, drawer); });
    drawer.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, drawer)) drawer.close(); });
  }

  function renderReasonsDetail(seedReport) {
    if (seedReport.isNonDegenerate) return '';
    const th = DATA.thresholds;
    const lines = [];
    for (const reason of seedReport.failureReasons) {
      if (reason === 'non-finite') lines.push('NaN: non-finite channel');
      if (reason === 'clipped') lines.push('CLIP: ' + (seedReport.clippedRatio == null ? 'n/a' : pct(seedReport.clippedRatio)) + ' >= ' + pct(th.maxClippedRatio, 0));
      if (reason === 'low-std') lines.push('STD: σL=' + (seedReport.luminanceStd == null ? 'n/a' : fmt(seedReport.luminanceStd)) + ' < ' + th.minLuminanceStd);
      if (reason === 'low-range') lines.push('RNG: P95−P5=' + (seedReport.luminanceRange90 == null ? 'n/a' : fmt(seedReport.luminanceRange90)) + ' < ' + th.minLuminanceIqr90);
    }
    return '<div style="color:var(--fail-fg);font-weight:600">' + escapeText(lines.join(' · ')) + '</div>';
  }

  function openEntryDrawer(entryKey, focusSeedIndex = -1) {
    const entry = DATA.entries[entryKey];
    if (!entry || !drawer || !drawerTitle || !drawerSubtitle || !drawerBody) return;
    drawerTitle.textContent = entry.id + (entry.label && entry.label !== entry.id ? ' — ' + entry.label : '');
    const subParts = [];
    if (entry.cellLabel) subParts.push('<span>Cell: <code>' + escapeText(entry.cellLabel) + '</code></span>');
    subParts.push('<span class="origin-badge origin-' + entry.lineageSource + '">' + escapeText(entry.lineageLabel) + '</span>');
    subParts.push('<span class="space-badge">' + escapeText(entry.space) + '</span>');
    if (entry.beatsBaselines) subParts.push('<span class="qual-badge qual-beats">★ Qualified + Beats Baselines</span>');
    else if (entry.isQualified) subParts.push('<span class="qual-badge qual-yes">Qualified</span>');
    drawerSubtitle.innerHTML = subParts.join(' ');

    const grammarJson = JSON.stringify({ version: 1, grammar: entry.grammar, space: entry.space }, null, 2);
    const s = entry.summary;
    const seedsHtml = entry.perSeed.map((sr, i) => {
      const jsonId = 'drawer-seed-json-' + i;
      const payload = JSON.stringify({ version: 1, grammar: entry.grammar, space: entry.space, seed: sr.seed });
      const firstReason = sr.failureReasons[0];
      const cls = sr.isNonDegenerate ? '' : ('tile-degenerate tile-' + (firstReason ?? 'low-std'));
      const badges = sr.isNonDegenerate ? '' : '<span class="tile-badges">' + sr.failureReasons.map(r => '<span class="micro-badge badge-' + r + '">' + reasonCode(r) + '</span>').join('') + '</span>';
      const stats = sr.isNonDegenerate
        ? 'sInt ' + fmt(sr.sInt) + ' · sComp ' + fmt(sr.sComp, 3) + '<br>sColor ' + fmt(sr.sColor, 3) + ' · sGrad ' + fmt(sr.sGrad, 3) + '<br>gBar ' + fmt(sr.gBar)
        : renderReasonsDetail(sr);
      return '<div class="drawer-seed-card ' + (i === focusSeedIndex ? 'is-focused' : '') + '">'
        + '<div class="drawer-seed-img-wrap ' + cls + '"><img src="' + tileUri(entry.fingerprint, sr.seed) + '" alt="' + escapeText(sr.seed) + '" />' + badges + '</div>'
        + '<div style="display:flex;justify-content:space-between;align-items:center;gap:4px"><code style="font-size:11.5px;font-weight:700">' + escapeText(sr.seed) + '</code>'
        + '<span class="copy"><button type="button" class="btn-small copy-btn" command="--copy" commandfor="' + jsonId + '" aria-label="Copy JSON with seed ' + escapeText(sr.seed) + '">Copy+seed</button><span class="copy-tip" role="status"></span></span>'
        + '<code id="' + jsonId + '" class="sr-only">' + escapeText(payload) + '</code></div>'
        + '<div class="drawer-seed-stats">' + stats + '</div>'
        + '</div>';
    }).join('');

    drawerBody.innerHTML = ''
      + (entry.description ? '<p style="margin-top:0;color:var(--muted)">' + escapeText(entry.description) + '</p>' : '')
      + '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px">'
      + '<span class="copy"><button type="button" class="btn-small copy-btn" command="--copy" commandfor="drawer-grammar-json" aria-label="Copy grammar JSON">Copy JSON ({ version: 1, grammar, space })</button><span class="copy-tip" role="status"></span></span>'
      + '<code id="drawer-grammar-json" class="sr-only">' + escapeText(grammarJson) + '</code>'
      + '</div>'
      + '<dl class="metric-strip" style="margin-bottom:14px">'
      + '<div><dt>Score</dt><dd>' + fmt(s.score) + '</dd></div>'
      + '<div><dt>Q(θ)</dt><dd>' + fmt(s.meanInterestingness) + '</dd></div>'
      + '<div><dt>S_comp</dt><dd>' + fmt(s.meanComp) + '</dd></div>'
      + '<div><dt>S_color</dt><dd>' + fmt(s.meanColorRichness) + '</dd></div>'
      + '<div><dt>S_grad</dt><dd>' + fmt(s.meanGradScore) + '</dd></div>'
      + '<div><dt>g_bar</dt><dd>' + fmt(s.meanGradient) + '</dd></div>'
      + '<div><dt>ND%</dt><dd>' + pct(s.nonDegenerateRate) + '</dd></div>'
      + '<div><dt>D_seed</dt><dd>' + fmt(s.seedDiversity) + '</dd></div>'
      + '</dl>'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:14px">'
      + '<h3 style="margin:0;font-size:14px">Operator weights</h3>'
      + '<div style="display:flex;gap:6px"><button type="button" class="btn-small" id="sort-w-desc">By weight</button><button type="button" class="btn-small" id="sort-w-name">By name</button></div>'
      + '</div>'
      + '<div id="drawer-weights">' + renderWeightsHtml(entry.grammar, 'weight') + '</div>'
      + '<h3 style="margin:18px 0 4px;font-size:14px">All evaluation seeds (' + entry.perSeed.length + ')</h3>'
      + '<div class="drawer-tiles-grid">' + seedsHtml + '</div>';

    document.getElementById('sort-w-desc')?.addEventListener('click', () => {
      const host = document.getElementById('drawer-weights');
      if (host) host.innerHTML = renderWeightsHtml(entry.grammar, 'weight');
    });
    document.getElementById('sort-w-name')?.addEventListener('click', () => {
      const host = document.getElementById('drawer-weights');
      if (host) host.innerHTML = renderWeightsHtml(entry.grammar, 'name');
    });

    if (!drawer.open) drawer.showModal();
    drawerBody.scrollTop = 0;
  }

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-open-entry]');
    if (!trigger) return;
    if (event.target.closest('.copy-btn, summary, details')) return;
    const key = trigger.getAttribute('data-open-entry');
    const focusSeedAttr = trigger.getAttribute('data-focus-seed');
    const focusSeed = focusSeedAttr === null ? -1 : Number(focusSeedAttr);
    if (key) openEntryDrawer(key, Number.isInteger(focusSeed) ? focusSeed : -1);
  });
})();
</script>
</body>
</html>
`;
}
