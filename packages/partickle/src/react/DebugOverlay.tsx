import type { ParticleStats } from './useParticleCanvas';

const panelStyle = {
    position: 'absolute',
    insetBlockStart: 12,
    insetInlineStart: 12,
    zIndex: 2,
    display: 'grid',
    gridTemplateColumns: 'auto auto',
    gap: '2px 12px',
    margin: 0,
    padding: '8px 10px',
    borderRadius: 8,
    border: '1px solid rgba(255, 255, 255, 0.14)',
    background: 'rgba(10, 14, 22, 0.72)',
    color: '#e8f1f5',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: 11,
    lineHeight: 1.5,
    pointerEvents: 'none',
} as const;

export function DebugOverlay({ stats }: { readonly stats: ParticleStats | null }) {
    if (stats === null) {
        return null;
    }

    const particles =
        stats.capacity === null
            ? String(stats.particles)
            : `${Math.round(stats.particles)} ≈ / pool ${Math.round(stats.capacity)}`;

    return (
        <aside style={panelStyle} aria-label="Statistiques de debug">
            <span>fps</span>
            <span>
                {stats.fps.toFixed(0)} · {stats.frameMs.toFixed(1)} ms
            </span>
            <span>canvas</span>
            <span>
                {stats.pixelWidth}×{stats.pixelHeight} px (dpr {stats.dpr.toFixed(1)})
            </span>
            <span>moteur · rendu</span>
            <span>
                {stats.engine} · {stats.renderer}
            </span>
            <span>preset</span>
            <span>{stats.presetId}</span>
            <span>traînée</span>
            <span>{stats.trail > 0 ? `${stats.trail.toFixed(2)} s` : 'aucune'}</span>
            <span>particules</span>
            <span>{particles}</span>
            <span>curseur</span>
            <span>
                {stats.pointer === null
                    ? '—'
                    : `${Math.round(stats.pointer.x)}, ${Math.round(stats.pointer.y)}`}
            </span>
        </aside>
    );
}
