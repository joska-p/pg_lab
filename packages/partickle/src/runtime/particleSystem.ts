import { spawnBurst, spawnFromEmitter } from '../core/emitter';
import type { Particle } from '../core/particle';
import { cullForLifecycle, stepParticles } from '../core/particle';
import type { ParticleOverrides, PresetDefinition, ResolvedParticleFields } from '../core/preset';
import { resolveLifecycle, resolveParticleFields } from '../core/preset';
import type { Point, Viewport } from '../core/types';

export interface ParticleSystem {
    readonly particles: readonly Particle[];
    readonly capacity: number | null;
    readonly elapsedSeconds: number;
    advance: (
        dt: number,
        preset: PresetDefinition,
        viewport: Viewport,
        overrides?: ParticleOverrides,
    ) => ResolvedParticleFields;
    burst: (
        origin: Point,
        preset: PresetDefinition,
        count: number,
        overrides?: ParticleOverrides,
    ) => void;
    reset: () => void;
}

function applyLifecycle(preset: PresetDefinition, particle: Particle): Particle {
    if (resolveLifecycle(preset) === 'persistent') {
        return { ...particle, lifetime: Number.POSITIVE_INFINITY };
    }

    return particle;
}

function spawnPresetParticle(
    preset: PresetDefinition,
    viewport: Viewport,
    rand: () => number,
): Particle {
    const originX = viewport.width * 0.5;
    const originY = viewport.height * preset.originY;
    const particle = spawnFromEmitter(originX, originY, preset.emitter, rand);

    return applyLifecycle(preset, particle);
}

export function createParticleSystem(rand: () => number): ParticleSystem {
    let particles: Particle[] = [];
    let capacity: number | null = null;
    let emitAccumulator = 0;
    let elapsed = 0;

    return {
        get particles() {
            return particles;
        },
        get capacity() {
            return capacity;
        },
        get elapsedSeconds() {
            return elapsed;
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

                if (capacity !== null && particles.length >= capacity) {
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
        burst(origin, preset, count, overrides) {
            const resolved = resolveParticleFields(preset, overrides);

            capacity = resolved.capacity;

            const room =
                capacity === null
                    ? Number.POSITIVE_INFINITY
                    : Math.max(0, capacity - particles.length);
            const spawned = spawnBurst(origin, preset.emitter, Math.min(count, room), rand);

            for (const particle of spawned) {
                particles.push(applyLifecycle(preset, particle));
            }
        },
        reset() {
            particles = [];
            capacity = null;
            emitAccumulator = 0;
            elapsed = 0;
        },
    };
}
