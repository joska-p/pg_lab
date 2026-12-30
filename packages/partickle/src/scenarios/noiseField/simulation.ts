import type { ForceField, ForceFieldContext } from '../../core/forceField';
import type { Particle } from '../../core/particle';
import { createParticle, stepParticles } from '../../core/particle';
import type { Point } from '../../core/types';

const MAX_PARTICLES = 6000;
const SPAWN_RADIUS = 16;
const SPAWN_SPEED_MIN = 25;
const SPAWN_SPEED_MAX = 150;
const LIFETIME_MIN = 1.6;
const LIFETIME_MAX = 3.8;

export function spawnBurst(
    particles: readonly Particle[],
    origin: Point,
    count: number,
    rand: () => number = Math.random,
): Particle[] {
    const spawnCount = Math.max(0, Math.min(count, MAX_PARTICLES));
    const overflow = particles.length + spawnCount - MAX_PARTICLES;
    const next = overflow > 0 ? particles.slice(overflow) : [...particles];

    for (let index = 0; index < spawnCount; index += 1) {
        const angle = rand() * Math.PI * 2;
        const radius = Math.sqrt(rand()) * SPAWN_RADIUS;
        const speed = SPAWN_SPEED_MIN + rand() * (SPAWN_SPEED_MAX - SPAWN_SPEED_MIN);
        const lifetime = LIFETIME_MIN + rand() * (LIFETIME_MAX - LIFETIME_MIN);

        next.push(
            createParticle(
                origin.x + Math.cos(angle) * radius,
                origin.y + Math.sin(angle) * radius,
                Math.cos(angle) * speed + (rand() - 0.5) * 40,
                Math.sin(angle) * speed + (rand() - 0.5) * 40,
                lifetime,
            ),
        );
    }

    return next;
}

export function stepNoiseParticles(
    particles: readonly Particle[],
    dt: number,
    drag: number,
    field: ForceField,
    context: ForceFieldContext,
): Particle[] {
    return stepParticles(particles, dt, { gravity: 0, drag, wind: 0 }, { field, context });
}
