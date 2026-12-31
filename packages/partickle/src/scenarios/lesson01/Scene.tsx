import { useState } from 'react';

import {
    DEFAULT_FLOW_SCALE,
    DEFAULT_FLOW_SPEED,
    DEFAULT_FORCE_RADIUS,
} from '../../core/forceField';
import { DebugOverlay } from '../../react/DebugOverlay';
import type { ParticleStats } from '../../react/useParticleCanvas';
import { useParticleCanvas } from '../../react/useParticleCanvas';
import { getPreset } from './presets';
import {
    useEngine,
    useFlow,
    usePointer,
    usePresetId,
    useRenderer,
    useTrail,
    useVortex,
    useWind,
} from './store';

export function Scene() {
    const presetId = usePresetId();
    const wind = useWind();
    const vortex = useVortex();
    const flow = useFlow();
    const pointer = usePointer();
    const engine = useEngine();
    const renderer = useRenderer();
    const trail = useTrail();
    const [stats, setStats] = useState<ParticleStats | null>(null);

    const { canvasRef } = useParticleCanvas({
        preset: getPreset(presetId),
        overrides: {
            forces: { wind },
            field: [
                { kind: 'vortex', strength: vortex, radius: DEFAULT_FORCE_RADIUS },
                {
                    kind: 'flow',
                    strength: flow,
                    scale: DEFAULT_FLOW_SCALE,
                    speed: DEFAULT_FLOW_SPEED,
                },
                { kind: 'pointer', strength: pointer, radius: DEFAULT_FORCE_RADIUS },
            ],
            trail,
        },
        renderer,
        engine,
        onStats: setStats,
    });

    return (
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <canvas
                key={`${engine}-${renderer}`}
                ref={canvasRef}
                style={{ display: 'block', width: '100%', height: '100%' }}
            />
            <DebugOverlay stats={stats} />
        </div>
    );
}
