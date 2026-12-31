import { useRef, useState } from 'react';

import type { ForceField } from '../../core/forceField';
import { DebugOverlay } from '../../react/DebugOverlay';
import type { ParticleFrame, ParticleStats } from '../../react/useParticleCanvas';
import { useParticleCanvas } from '../../react/useParticleCanvas';
import { drawFieldOverlay } from './fieldOverlay';
import { NOISE_FIELD_PRESET } from './preset';
import {
    useBurstSize,
    useDrag,
    useNoiseScale,
    useNoiseSpeed,
    useShowField,
    useStrength,
} from './store';

const OVERLAY_INTERVAL = 0.08;

export function Scene() {
    const overlayRef = useRef<HTMLCanvasElement | null>(null);
    const overlayTimingRef = useRef({ drawnAt: 0, wasVisible: false });
    const [stats, setStats] = useState<ParticleStats | null>(null);
    const noiseScale = useNoiseScale();
    const noiseSpeed = useNoiseSpeed();
    const strength = useStrength();
    const drag = useDrag();
    const burstSize = useBurstSize();
    const showField = useShowField();

    const noise = { scale: noiseScale, speed: noiseSpeed, strength };
    const field: ForceField = [{ kind: 'noise', ...noise }];

    const drawOverlay = (frame: ParticleFrame) => {
        const overlay = overlayRef.current;

        if (overlay === null) {
            return;
        }

        const context = overlay.getContext('2d');

        if (context === null) {
            throw new Error("Can't load overlay 2d context");
        }

        const timing = overlayTimingRef.current;
        const pixelWidth = Math.round(frame.viewport.width * frame.dpr);
        const pixelHeight = Math.round(frame.viewport.height * frame.dpr);

        if (overlay.width !== pixelWidth || overlay.height !== pixelHeight) {
            overlay.width = pixelWidth;
            overlay.height = pixelHeight;
            timing.drawnAt = 0;
            timing.wasVisible = false;
        }

        if (!showField) {
            if (timing.wasVisible) {
                context.setTransform(frame.dpr, 0, 0, frame.dpr, 0, 0);
                context.clearRect(0, 0, frame.viewport.width, frame.viewport.height);
                timing.wasVisible = false;
            }

            return;
        }

        if (
            timing.wasVisible &&
            frame.time >= timing.drawnAt &&
            frame.time - timing.drawnAt < OVERLAY_INTERVAL
        ) {
            return;
        }

        drawFieldOverlay(
            context,
            frame.viewport.width,
            frame.viewport.height,
            frame.dpr,
            frame.time,
            noise,
        );
        timing.drawnAt = frame.time;
        timing.wasVisible = true;
    };

    const { canvasRef } = useParticleCanvas({
        preset: NOISE_FIELD_PRESET,
        overrides: {
            forces: { drag },
            field,
        },
        burstCount: burstSize,
        onStats: setStats,
        onFrame: drawOverlay,
    });

    return (
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <canvas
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
