import { getEffectEntry } from './effects';
import { useParticleCanvas } from './lib/react/useParticleCanvas';
import { useEffectPreset, useEmitRate, useRenderer, useWind } from './store';

export function Scene() {
    const effectPresetId = useEffectPreset();
    const renderer = useRenderer();
    const wind = useWind();
    const emitRate = useEmitRate();
    const canvasRef = useParticleCanvas({
        preset: getEffectEntry(effectPresetId),
        overrides: { emitRate, forces: { wind } },
        renderer,
    });

    return (
        <canvas
            key={renderer}
            ref={canvasRef}
            style={{ display: 'block', width: '100%', height: '100%' }}
        />
    );
}
