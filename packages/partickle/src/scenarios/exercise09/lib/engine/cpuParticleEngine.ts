import type { PresetDefinition } from '../core/preset';
import type { ParticleRenderer } from '../render/renderer';
import { createParticleSystem } from '../runtime/particleSystem';
import type { ParticleEngine } from './particleEngine';

export function createCpuParticleEngine(
    renderer: ParticleRenderer,
    rand: () => number,
): ParticleEngine {
    const system = createParticleSystem(rand);
    let preset: PresetDefinition | null = null;

    return {
        resize(width, height, dpr) {
            renderer.resize(width, height, dpr);
        },
        setPreset(nextPreset) {
            preset = nextPreset;
            renderer.setPreset(nextPreset);
            system.reset();
        },
        advance(dt, viewport, overrides) {
            if (preset === null) {
                return;
            }

            system.advance(dt, preset, viewport, overrides);
        },
        draw() {
            renderer.draw(system.particles);
        },
        dispose() {
            renderer.dispose();
        },
    };
}
