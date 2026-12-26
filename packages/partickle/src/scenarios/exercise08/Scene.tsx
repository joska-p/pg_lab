import { useParticleCanvas } from '../../react/useParticleCanvas';
import { getEffectEntry } from './effects';
import { useEffectPreset, useWind } from './store';

export function Scene() {
    const effectPresetId = useEffectPreset();
    const wind = useWind();
    // Starter scene: renders with Canvas 2D until the hook learns about the renderer.
    const canvasRef = useParticleCanvas({
        preset: getEffectEntry(effectPresetId),
        wind,
    });

    return <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />;
}
