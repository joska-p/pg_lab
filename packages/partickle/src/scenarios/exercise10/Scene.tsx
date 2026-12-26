import { useParticleCanvas } from './lib/react/useParticleCanvas';
import { getPreset } from './presets';
import { usePresetId, useFlow, usePointer, useVortex, useWind } from './store';

export function Scene() {
    const presetId = usePresetId();
    const wind = useWind();
    const vortex = useVortex();
    const flow = useFlow();
    const pointer = usePointer();
    const canvasRef = useParticleCanvas({
        preset: getPreset(presetId),
        overrides: {
            forces: { wind },
            field: { vortex, flow, pointer },
        },
        renderer: 'webgl',
        engine: 'gpu',
    });

    return <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />;
}
