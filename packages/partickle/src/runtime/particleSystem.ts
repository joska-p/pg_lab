import { spawnFromEmitter } from '../core/emitter';
import type { Particle } from '../core/particle';
import { stepParticles } from '../core/particle';
import type { EffectPresetDefinition } from '../core/preset';

export interface Viewport {
    readonly width: number;
    readonly height: number;
}

export interface ParticleSystem {
    readonly particles: readonly Particle[];
    advance: (
        dt: number,
        preset: EffectPresetDefinition,
        viewport: Viewport,
        wind?: number,
    ) => void;
    reset: () => void;
}

function spawnPresetParticle(
    preset: EffectPresetDefinition,
    viewport: Viewport,
    rand: () => number,
): Particle {
    const originX = viewport.width * 0.5;
    const originY = viewport.height * preset.originY;

    return spawnFromEmitter(originX, originY, preset.emitter, rand);
}

export function createParticleSystem(rand: () => number): ParticleSystem {
    let particles: Particle[] = [];
    let emitAccumulator = 0;

    return {
        get particles() {
            return particles;
        },
        advance(dt, preset, viewport, wind) {
            emitAccumulator += preset.emitRate * dt;

            while (emitAccumulator >= 1) {
                particles.push(spawnPresetParticle(preset, viewport, rand));
                emitAccumulator -= 1;
            }

            particles = stepParticles(particles, dt, {
                ...preset.forces,
                wind: wind ?? preset.forces.wind,
            });
        },
        reset() {
            particles = [];
            emitAccumulator = 0;
        },
    };
}
