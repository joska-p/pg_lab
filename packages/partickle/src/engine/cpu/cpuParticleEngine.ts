import type { PresetDefinition, ResolvedParticleFields } from '../../core/preset';
import type { ParticleRenderer } from '../../render/types';
import { createParticleSystem } from '../../runtime/particleSystem';
import type { ParticleEngine } from '../types';

export function createCpuParticleEngine(
    renderer: ParticleRenderer,
    rand: () => number,
): ParticleEngine {
    const system = createParticleSystem(rand);
    let preset: PresetDefinition | null = null;
    let dt = 0;
    let resolved: ResolvedParticleFields | null = null;

    return {
        resize(width, height, dpr) {
            renderer.resize(width, height, dpr);
        },
        setPreset(nextPreset) {
            preset = nextPreset;
            renderer.setPreset(nextPreset);
            system.reset();
        },
        advance(nextDt, viewport, overrides) {
            if (preset === null) {
                return;
            }

            dt = nextDt;

            resolved = system.advance(nextDt, preset, viewport, overrides);
        },
        draw() {
            renderer.draw(system.particles, dt, resolved?.trail ?? 0);
        },
        dispose() {
            renderer.dispose();
        },
        getStats() {
            return {
                particles: system.particles.length,
                capacity: system.capacity > 0 ? system.capacity : null,
            };
        },
    };
}
