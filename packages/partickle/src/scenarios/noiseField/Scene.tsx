import { useRef, useState } from 'react';

import type { ForceField } from '../../core/forceField';
import { DebugOverlay } from '../../react/DebugOverlay';
import type { ParticleFrame, ParticleStats } from '../../react/useParticleCanvas';
import { useParticleCanvas } from '../../react/useParticleCanvas';
import type { FieldOverlay } from './fieldOverlay';
import { createFieldOverlay } from './fieldOverlay';
import { NOISE_FIELD_PRESET } from './preset';
import {
    useBurstSize,
    useDrag,
    useEngine,
    useNoiseScale,
    useNoiseSpeed,
    useShowField,
    useStrength,
} from './store';

export function Scene() {
    const overlayRef = useRef<HTMLCanvasElement | null>(null);
    const fieldOverlayRef = useRef<FieldOverlay | null>(null);
    const [stats, setStats] = useState<ParticleStats | null>(null);
    const noiseScale = useNoiseScale();
    const noiseSpeed = useNoiseSpeed();
    const strength = useStrength();
    const drag = useDrag();
    const burstSize = useBurstSize();
    const showField = useShowField();
    const engine = useEngine();

    const noise = { scale: noiseScale, speed: noiseSpeed, strength };
    const field: ForceField = [{ kind: 'noise', ...noise }];

    const drawOverlay = (frame: ParticleFrame) => {
        const canvas = overlayRef.current;

        if (canvas === null) {
            return;
        }

        let overlay = fieldOverlayRef.current;

        if (overlay === null) {
            overlay = createFieldOverlay(canvas);
            fieldOverlayRef.current = overlay;
        }

        overlay.draw(frame.elapsedSeconds, frame.viewport, frame.dpr, noise, showField);
    };

    const { canvasRef } = useParticleCanvas({
        preset: NOISE_FIELD_PRESET,
        overrides: {
            forces: { drag },
            field,
        },
        burstCount: burstSize,
        engine,
        onStats: setStats,
        onFrame: drawOverlay,
    });

    return (
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <canvas
                // Switching context types requires a fresh canvas element.
                key={engine}
                ref={canvasRef}
                style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'block',
                    width: '100%',
                    height: '100%',
                    cursor: 'crosshair',
                }}
            />
            <canvas
                ref={overlayRef}
                aria-hidden="true"
                style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'block',
                    width: '100%',
                    height: '100%',
                    pointerEvents: 'none',
                }}
            />
            <DebugOverlay stats={stats} />
        </div>
    );
}
