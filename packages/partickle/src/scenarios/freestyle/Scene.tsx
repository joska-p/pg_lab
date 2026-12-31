import { useState } from 'react';

import { DebugOverlay } from '../../react/DebugOverlay';
import type { ParticleStats } from '../../react/useParticleCanvas';
import { useParticleCanvas } from '../../react/useParticleCanvas';
import { getPreset } from './presets';
import { usePresetId } from './store';

export function Scene() {
    const presetId = usePresetId();
    const [stats, setStats] = useState<ParticleStats | null>(null);

    const { canvasRef } = useParticleCanvas({
        preset: getPreset(presetId),
        onStats: setStats,
        engine: 'gpu',
        renderer: 'webgl',
    });

    return (
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <canvas
                key="freestyle"
                ref={canvasRef}
                style={{ display: 'block', width: '100%', height: '100%' }}
            />
            <DebugOverlay stats={stats} />
        </div>
    );
}
