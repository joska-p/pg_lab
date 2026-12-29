import type { Particle } from '../../core/particle';
import { createParticle, isDead } from '../../core/particle';
import type { Point } from '../../core/types';
import type { NoiseFieldConfig } from './noise';
import { sampleNoiseForce } from './noise';

const MAX_PARTICLES = 6000;
const SPAWN_RADIUS = 16;
const SPAWN_SPEED_MIN = 25;
const SPAWN_SPEED_MAX = 150;
const LIFETIME_MIN = 1.6;
const LIFETIME_MAX = 3.8;

export interface ParticleSimulationConfig extends NoiseFieldConfig {
    readonly drag: number;
}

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

// The core field sampler is a fixed parameter record and stepParticles only accepts
// it; this local step probes the missing custom-field seam as a pure function.
export function stepNoiseParticles(
    particles: readonly Particle[],
    dt: number,
    time: number,
    config: ParticleSimulationConfig,
): Particle[] {
    const damping = Math.exp(-config.drag * dt);
    const alive: Particle[] = [];

    for (const particle of particles) {
        const force = sampleNoiseForce(particle.x, particle.y, time, config);
        const vx = particle.vx * damping + force.x * dt;
        const vy = particle.vy * damping + force.y * dt;
        const next: Particle = {
            ...particle,
            x: particle.x + vx * dt,
            y: particle.y + vy * dt,
            vx,
            vy,
            age: particle.age + dt,
        };

        if (!isDead(next)) {
            alive.push(next);
        }
    }

    return alive;
}
