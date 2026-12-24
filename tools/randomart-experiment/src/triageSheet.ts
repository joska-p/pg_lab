import { TRIAGE_RAW_METRICS, TRIAGE_STRUCTURAL_PINS } from './triage.ts';
import type { TriageRawMetric, TriageReport } from './triage.ts';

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

function formatMetric(value: number | undefined, digits = 4): string {
    return value === undefined ? 'n/a' : value.toFixed(digits);
}

function formatPercent(value: number): string {
    return `${(value * 100).toFixed(1)}%`;
}

function renderCard(
    sheetIndex: number,
    seed: string,
    expressionId: string,
    tileUri: string,
    metricsHtml: string,
): string {
    return `<article class="card" data-expression-id="${escapeHtml(expressionId)}" data-seed="${escapeHtml(seed)}">
    <div class="thumb-wrap"><img src="${tileUri}" width="64" height="64" alt="RandomArt expression ${escapeHtml(seed)}" /></div>
    <div class="card-meta"><span class="idx">#${String(sheetIndex).padStart(3, '0')}</span><code class="seed">${escapeHtml(seed)}</code></div>
    <div class="label-row" role="group" aria-label="Label for ${escapeHtml(seed)}">
      <button type="button" class="label-btn label-like" data-label="like" aria-pressed="false">Like</button>
      <button type="button" class="label-btn label-neutral" data-label="neutral" aria-pressed="false">Neutral</button>
      <button type="button" class="label-btn label-reject" data-label="reject" aria-pressed="false">Reject</button>
    </div>
    <input type="text" class="style-input" maxlength="128" placeholder="style / cluster tag (optional)" aria-label="Style or cluster tag for ${escapeHtml(seed)}" />
    <div class="card-actions">
      <button type="button" class="btn copy-btn" data-copy="grammar">Copy JSON</button>
      <button type="button" class="btn copy-btn" data-copy="seed">Copy JSON + seed</button>
    </div>
    <div class="metrics">${metricsHtml}</div>
  </article>`;
}

function metricsHtmlFor(metrics: TriageReport['sheet'][number]['metrics']): string {
    return TRIAGE_RAW_METRICS.map((metric: TriageRawMetric) => {
        const value = metrics[metric];

        return `${metric} ${formatMetric(value)}`;
    }).join(' · ');
}

function renderCoverageTable(report: TriageReport): string {
    const rows = TRIAGE_RAW_METRICS.map((metric) => {
        const coverage = report.descriptorCoverage.metrics[metric];

        return `<tr><td><code>${metric}</code></td><td>${formatMetric(coverage.pool.min)} / ${formatMetric(coverage.pool.median)} / ${formatMetric(coverage.pool.max)}</td><td>${formatMetric(coverage.sheet.min)} / ${formatMetric(coverage.sheet.median)} / ${formatMetric(coverage.sheet.max)}</td></tr>`;
    }).join('');

    return `<table>
      <thead><tr><th>Metric</th><th>Pool min / median / max</th><th>Sheet min / median / max</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

/** Build the single-file, self-contained HTML triage sheet with embedded PNG data URIs. */
export function buildTriageSheetHtml(
    report: TriageReport,
    tileDataUris: ReadonlyMap<string, string>,
): string {
    const cards = report.sheet
        .map((entry) => {
            const tileUri = tileDataUris.get(entry.expressionId);

            if (tileUri === undefined) {
                throw new Error(`Missing tile data URI for expression ${entry.expressionId}`);
            }

            return renderCard(
                entry.sheetIndex,
                entry.seed,
                entry.expressionId,
                tileUri,
                metricsHtmlFor(entry.metrics),
            );
        })
        .join('\n');

    const clientData = {
        runId: report.runId,
        createdAt: report.createdAt,
        grammar: report.grammar,
        space: report.space,
        entries: report.sheet,
    };
    const scorePool = report.scoreDistribution.pool;
    const scoreSheet = report.scoreDistribution.sheet;
    const strata = report.descriptorCoverage.stratification;
    const total = report.sheet.length;

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<title>RandomArt sRGB Triage Sheet — ${escapeHtml(report.runId)}</title>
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
  --neutral-bg: light-dark(#fff3d6, #3a2d12);
  --neutral-fg: light-dark(#8a5a00, #f2c265);
  --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --sans: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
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
code, .seed, .idx, .metrics { font-family: var(--mono); font-variant-numeric: tabular-nums; }
.page { max-width: 1640px; margin: 0 auto; padding: 20px 24px 64px; }
.header {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 18px 20px;
  margin-bottom: 16px;
}
.header h1 { margin: 0 0 6px; font-size: 20px; font-weight: 650; }
.meta { display: flex; flex-wrap: wrap; gap: 6px 16px; color: var(--muted); font-size: 12.5px; margin-bottom: 10px; }
.instructions { margin: 0; color: var(--muted); font-size: 13px; max-width: 100ch; }
details.coverage { margin-top: 12px; border-top: 1px solid var(--border); padding-top: 10px; font-size: 12.5px; }
details.coverage summary { cursor: pointer; font-weight: 600; }
details.coverage h3 { margin: 12px 0 4px; font-size: 13px; }
details.coverage p { margin: 4px 0; color: var(--muted); }
details.coverage table { border-collapse: collapse; width: 100%; margin-top: 6px; }
details.coverage th, details.coverage td { border-bottom: 1px solid var(--border); padding: 5px 8px; text-align: left; white-space: nowrap; }
details.coverage th { color: var(--muted); background: var(--surface-2); font-weight: 600; }
.toolbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
  background: color-mix(in srgb, var(--bg) 92%, transparent);
  backdrop-filter: blur(8px);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 10px 14px;
  margin-bottom: 16px;
}
.progress { font-weight: 650; margin-inline-end: auto; }
.progress span { color: var(--muted); font-weight: 500; }
.toolbar label { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; color: var(--muted); }
select, .btn, .label-btn, .style-input {
  font: inherit;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 6px;
}
select { padding: 5px 8px; font-size: 12.5px; }
.btn {
  appearance: none;
  padding: 5px 10px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  min-block-size: 28px;
}
.btn:hover { border-color: var(--accent); }
.btn-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
.btn-primary:hover { filter: brightness(1.08); }
.export-status { color: var(--muted); font-size: 12.5px; min-inline-size: 14ch; }
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(224px, 1fr));
  gap: 12px;
}
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.card[hidden] { display: none; }
.card[data-label="like"] { border-color: color-mix(in srgb, var(--pass-fg) 55%, var(--border)); }
.card[data-label="neutral"] { border-color: color-mix(in srgb, var(--neutral-fg) 55%, var(--border)); }
.card[data-label="reject"] { border-color: color-mix(in srgb, var(--fail-fg) 55%, var(--border)); }
.thumb-wrap {
  display: flex;
  justify-content: center;
  background: #121216;
  border-radius: 6px;
  overflow: hidden;
  padding: 8px;
}
.thumb-wrap img {
  display: block;
  width: 128px;
  height: 128px;
  max-width: 100%;
  image-rendering: pixelated;
}
.card-meta { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11.5px; }
.idx { color: var(--muted); }
.seed { overflow-wrap: anywhere; font-size: 11px; }
.label-row { display: flex; gap: 5px; }
.label-btn {
  appearance: none;
  flex: 1;
  padding: 5px 4px;
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
  min-block-size: 30px;
}
.label-btn:hover { border-color: var(--accent); }
.label-like[aria-pressed="true"] { background: var(--pass-bg); color: var(--pass-fg); border-color: var(--pass-fg); }
.label-neutral[aria-pressed="true"] { background: var(--neutral-bg); color: var(--neutral-fg); border-color: var(--neutral-fg); }
.label-reject[aria-pressed="true"] { background: var(--fail-bg); color: var(--fail-fg); border-color: var(--fail-fg); }
.style-input { width: 100%; padding: 5px 7px; font-size: 12px; min-block-size: 30px; }
.card-actions { display: flex; flex-wrap: wrap; gap: 5px; }
.copy-btn[data-copy-state="ok"] { color: var(--pass-fg); border-color: var(--pass-fg); }
.copy-btn[data-copy-state="error"] { color: var(--fail-fg); border-color: var(--fail-fg); }
.metrics { display: none; color: var(--muted); font-size: 10.5px; line-height: 1.35; overflow-wrap: anywhere; }
body.show-metrics .metrics { display: block; }
.empty { color: var(--muted); padding: 24px 0; }
</style>
</head>
<body>
<main class="page">
  <header class="header">
    <h1>RandomArt uniform sRGB triage sheet</h1>
    <div class="meta">
      <span>Run: <code>${escapeHtml(report.runId)}</code></span>
      <span>Created: <code>${escapeHtml(report.createdAt)}</code></span>
      <span>Sheet: <strong>${total}</strong> stratified non-degenerate images</span>
      <span>Pool: <strong>${report.pool.renderedAstCount}</strong> rendered ASTs</span>
      <span>Non-degenerate rate: <strong>${formatPercent(report.pool.nonDegenerateRate)}</strong></span>
      <span>Duration: <code>${(report.durationMs / 1000).toFixed(1)}s</code></span>
    </div>
    <p class="instructions">Label each image <strong>Like</strong>, <strong>Neutral</strong>, or <strong>Reject</strong>, optionally add a style or cluster tag, then export <code>labels.json</code>. Labels stay in this browser between reloads; export before clearing browser data or switching browsers.</p>
    <details class="coverage">
      <summary>Sampling, grammar &amp; descriptor coverage</summary>
      <p>Grammar: uniform baseline — all 20 operators at weight 8, <code>minDepth=${TRIAGE_STRUCTURAL_PINS.minDepth}</code>, <code>maxDepth=${TRIAGE_STRUCTURAL_PINS.maxDepth}</code>, <code>maxNodes=${TRIAGE_STRUCTURAL_PINS.maxNodes}</code>, <code>shareDepth=${TRIAGE_STRUCTURAL_PINS.shareDepth}</code>, <code>space=${escapeHtml(report.space)}</code>.</p>
      <p>Selection: ${strata.binCount} quartile bins per descriptor over <code>${strata.descriptors.join(', ')}</code> across ${strata.occupiedStratumCount} occupied strata (${strata.selectedStratumCount} represented), plus descriptor min/max anchors; not ranked by current score.</p>
      <p>Pool: ${report.pool.uniqueAstCount} unique ASTs from ${report.pool.attempts} seeds (${report.pool.duplicateCount} duplicate ASTs); current score median pool ${formatMetric(scorePool.median)} vs sheet ${formatMetric(scoreSheet.median)} (pool min ${formatMetric(scorePool.min)}, max ${formatMetric(scorePool.max)}).</p>
      <p>Render config: <code>${escapeHtml(report.renderConfigVersion)}</code> · Scoring: <code>${escapeHtml(report.scoringVersion)}</code> · Failure combinations: <code>${escapeHtml(JSON.stringify(report.pool.failureCombinationCounts))}</code></p>
      ${renderCoverageTable(report)}
    </details>
  </header>

  <div class="toolbar">
    <div class="progress" id="progress" role="status" aria-live="polite">0 / ${total} labeled</div>
    <label>Show
      <select id="filter" aria-label="Filter images by label">
        <option value="all">All</option>
        <option value="unlabeled">Unlabeled</option>
        <option value="like">Like</option>
        <option value="neutral">Neutral</option>
        <option value="reject">Reject</option>
      </select>
    </label>
    <label><input type="checkbox" id="show-metrics" /> Show metrics</label>
    <button type="button" class="btn btn-primary" id="export-labels">Export labels.json</button>
    <span class="export-status" id="export-status" role="status" aria-live="polite"></span>
  </div>

  <section class="grid" id="sheet-grid">
${cards}
  </section>
  <p class="empty" id="empty-state" hidden>No images match this filter.</p>
</main>

<script id="triage-data" type="application/json">${escapeJsonForScript(clientData)}</script>
<script>
(() => {
  const dataEl = document.getElementById('triage-data');
  const DATA = JSON.parse(dataEl.textContent);
  const entriesById = new Map(DATA.entries.map((entry) => [entry.expressionId, entry]));
  const cards = [...document.querySelectorAll('.card')];
  const cardsById = new Map(cards.map((card) => [card.dataset.expressionId, card]));
  const progressEl = document.getElementById('progress');
  const filterEl = document.getElementById('filter');
  const showMetricsEl = document.getElementById('show-metrics');
  const exportBtn = document.getElementById('export-labels');
  const exportStatus = document.getElementById('export-status');
  const emptyState = document.getElementById('empty-state');
  const STORAGE_KEY = 'randomart-triage:' + DATA.runId;
  const LABELS = ['like', 'neutral', 'reject'];
  let state = {};

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      for (const [id, value] of Object.entries(saved)) {
        if (!value || typeof value !== 'object') continue;
        const label = LABELS.includes(value.label) ? value.label : null;
        const styleTag = typeof value.styleTag === 'string' ? value.styleTag.slice(0, 128) : '';
        state[id] = { label, styleTag };
      }
    }
  } catch {
    state = {};
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage can be unavailable on file:// or in private mode; in-memory state still works.
    }
  }

  function ensureState(expressionId) {
    if (!state[expressionId]) {
      state[expressionId] = { label: null, styleTag: '' };
    }
    return state[expressionId];
  }

  function labelOf(expressionId) {
    return state[expressionId]?.label ?? null;
  }

  function renderCard(labelCard, entryState) {
    const expressionId = labelCard.dataset.expressionId;
    const label = entryState?.label ?? null;
    labelCard.dataset.label = label ?? '';
    for (const btn of labelCard.querySelectorAll('.label-btn')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.label === label));
    }
    const styleInput = labelCard.querySelector('.style-input');
    if (styleInput && document.activeElement !== styleInput) {
      styleInput.value = entryState?.styleTag ?? '';
    }
  }

  function applyFilter() {
    const filter = filterEl.value;
    let visibleCount = 0;
    for (const card of cards) {
      const label = labelOf(card.dataset.expressionId);
      const matches = filter === 'all'
        || (filter === 'unlabeled' && label === null)
        || filter === label;
      card.hidden = !matches;
      if (matches) visibleCount++;
    }
    emptyState.hidden = visibleCount > 0;
  }

  function updateProgress() {
    let labeled = 0;
    const counts = { like: 0, neutral: 0, reject: 0 };
    for (const entry of DATA.entries) {
      const label = labelOf(entry.expressionId);
      if (label) {
        labeled++;
        counts[label]++;
      }
    }
    progressEl.innerHTML = labeled + ' / ' + DATA.entries.length + ' labeled <span>(' + counts.like + ' like · ' + counts.neutral + ' neutral · ' + counts.reject + ' reject)</span>';
  }

  for (const card of cards) {
    const expressionId = card.dataset.expressionId;
    const entryState = state[expressionId];
    renderCard(card, entryState);

    for (const btn of card.querySelectorAll('.label-btn')) {
      btn.addEventListener('click', () => {
        const current = ensureState(expressionId);
        const next = current.label === btn.dataset.label ? null : btn.dataset.label;
        current.label = next;
        saveState();
        renderCard(card, current);
        updateProgress();
        applyFilter();
      });
    }

    const styleInput = card.querySelector('.style-input');
    if (styleInput) {
      styleInput.addEventListener('input', () => {
        ensureState(expressionId).styleTag = styleInput.value.slice(0, 128);
        saveState();
      });
    }
  }

  let lastMessage = '';
  function setExportStatus(message) {
    if (message === lastMessage) message += '\u00A0';
    lastMessage = message;
    exportStatus.textContent = message;
  }

  function payloadFor(card, kind) {
    const entry = entriesById.get(card.dataset.expressionId);
    if (!entry) return '';
    const payload = kind === 'seed'
      ? { version: 1, grammar: DATA.grammar, space: DATA.space, seed: entry.seed }
      : { version: 1, grammar: DATA.grammar, space: DATA.space };
    return JSON.stringify(payload, null, 2);
  }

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

  async function copyText(text) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        return legacyCopy(text);
      }
    }
    return legacyCopy(text);
  }

  for (const btn of document.querySelectorAll('.copy-btn')) {
    btn.addEventListener('click', async () => {
      const card = btn.closest('.card');
      if (!card) return;
      const original = btn.textContent;
      const ok = await copyText(payloadFor(card, btn.dataset.copy));
      btn.dataset.copyState = ok ? 'ok' : 'error';
      btn.textContent = ok ? 'Copied' : 'Copy failed';
      setTimeout(() => {
        btn.removeAttribute('data-copy-state');
        btn.textContent = original;
      }, 1200);
    });
  }

  filterEl.addEventListener('change', applyFilter);
  showMetricsEl.addEventListener('change', () => {
    document.body.classList.toggle('show-metrics', showMetricsEl.checked);
  });

  exportBtn.addEventListener('click', () => {
    const labels = [];
    for (const entry of DATA.entries) {
      const entryState = state[entry.expressionId];
      if (!entryState?.label) continue;
      const item = {
        expressionId: entry.expressionId,
        seed: entry.seed,
        expression: entry.expression,
        space: DATA.space,
        metrics: entry.metrics,
        label: entryState.label,
      };
      const styleTag = (entryState.styleTag || '').trim();
      if (styleTag) item.styleTag = styleTag;
      labels.push(item);
    }
    if (labels.length === 0) {
      setExportStatus('Label at least one image before exporting.');
      return;
    }
    const payload = {
      version: 1,
      runId: DATA.runId,
      createdAt: DATA.createdAt,
      grammar: DATA.grammar,
      space: DATA.space,
      labels,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2) + '\\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'labels.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportStatus('Exported ' + labels.length + ' labeled image' + (labels.length === 1 ? '' : 's') + ' to labels.json.');
  });

  updateProgress();
  applyFilter();
})();
</script>
</body>
</html>
`;
}
