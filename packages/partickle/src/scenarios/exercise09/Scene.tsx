import { useParticleCanvas } from '../../react/useParticleCanvas';
import { getEffectEntry } from './effects';
import { useEffectPreset, useEngine, useWind } from './store';

export function Scene() {
    const effectPresetId = useEffectPreset();
    const wind = useWind();
    const engine = useEngine();
    const canvasRef = useParticleCanvas({
        preset: getEffectEntry(effectPresetId),
        overrides: { forces: { wind } },
        renderer: 'webgl',
        engine,
    });

    return (
        <canvas
            key={engine}
            ref={canvasRef}
            style={{ display: 'block', width: '100%', height: '100%' }}
        />
    );
}
