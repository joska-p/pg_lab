import { spawnFromEmitter } from '../core/emitter';
import type { Particle } from '../core/particle';
import { cullForLifecycle, stepParticles } from '../core/particle';
import type { ParticleOverrides, PresetDefinition, ResolvedParticleFields } from '../core/preset';
import { resolveParticleFields } from '../core/preset';
import type { Viewport } from '../core/types';

export interface ParticleSystem {
    readonly particles: readonly Particle[];
    readonly capacity: number;
    advance: (
        dt: number,
        preset: PresetDefinition,
        viewport: Viewport,
        overrides?: ParticleOverrides,
    ) => ResolvedParticleFields;
    reset: () => void;
}

function spawnPresetParticle(
    preset: PresetDefinition,
    viewport: Viewport,
    rand: () => number,
): Particle {
    const originX = viewport.width * 0.5;
    const originY = viewport.height * preset.originY;
    const particle = spawnFromEmitter(originX, originY, preset.emitter, rand);

    if (preset.lifecycle === 'persistent') {
        return { ...particle, lifetime: Number.POSITIVE_INFINITY };
    }

    return particle;
}

export function createParticleSystem(rand: () => number): ParticleSystem {
    let particles: Particle[] = [];
    let capacity = 0;
    let emitAccumulator = 0;
    let elapsed = 0;

    return {
        get particles() {
            return particles;
        },
        get capacity() {
            return capacity;
        },
        advance(dt, preset, viewport, overrides) {
            const resolved = resolveParticleFields(preset, overrides);

            capacity = resolved.capacity;
            elapsed += dt;

            const fieldStep = {
                field: resolved.field,
                context: {
                    time: elapsed,
                    pointer: overrides?.pointer ?? null,
                    center: { x: viewport.width * 0.5, y: viewport.height * 0.5 },
                    viewport,
                },
            };

            emitAccumulator += resolved.emitRate * dt;

            while (emitAccumulator >= 1) {
                emitAccumulator -= 1;

                if (particles.length >= capacity) {
                    continue;
                }

                particles.push(spawnPresetParticle(preset, viewport, rand));
            }

            particles = stepParticles(
                particles,
                dt,
                resolved.forces,
                fieldStep,
                cullForLifecycle(resolved.lifecycle),
                viewport,
            );

            return resolved;
        },
        reset() {
            particles = [];
            capacity = 0;
            emitAccumulator = 0;
            elapsed = 0;
        },
    };
}
