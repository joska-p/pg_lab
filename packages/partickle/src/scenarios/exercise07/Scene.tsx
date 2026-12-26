import { getEffectEntry } from './effects';
import { useParticleCanvas } from './lib/react/useParticleCanvas';
import { useEffectPreset, useWind } from './store';

export function Scene() {
    const effectPresetId = useEffectPreset();
    const wind = useWind();
    const canvasRef = useParticleCanvas({
        preset: getEffectEntry(effectPresetId),
        overrides: { forces: { wind } },
    });

    return <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />;
}
