import { spawnFromEmitter } from '../core/emitter';
import type { Particle } from '../core/particle';
import { stepParticles } from '../core/particle';
import type { ParticleOverrides, PresetDefinition } from '../core/preset';
import { resolveParticleFields } from '../core/preset';

export interface Viewport {
    readonly width: number;
    readonly height: number;
}

export interface ParticleSystem {
    readonly particles: readonly Particle[];
    advance: (
        dt: number,
        preset: PresetDefinition,
        viewport: Viewport,
        overrides?: ParticleOverrides,
    ) => void;
    reset: () => void;
}

function spawnPresetParticle(
    preset: PresetDefinition,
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
    let elapsed = 0;

    return {
        get particles() {
            return particles;
        },
        advance(dt, preset, viewport, overrides) {
            const { emitRate, forces, field } = resolveParticleFields(preset, overrides);

            elapsed += dt;

            const fieldStep = {
                field,
                context: {
                    time: elapsed,
                    pointer: overrides?.pointer ?? null,
                    center: { x: viewport.width * 0.5, y: viewport.height * 0.5 },
                },
            };

            emitAccumulator += emitRate * dt;

            while (emitAccumulator >= 1) {
                particles.push(spawnPresetParticle(preset, viewport, rand));
                emitAccumulator -= 1;
            }

            particles = stepParticles(particles, dt, forces, fieldStep);
        },
        reset() {
            particles = [];
            emitAccumulator = 0;
            elapsed = 0;
        },
    };
}
