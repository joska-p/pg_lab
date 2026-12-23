// Frozen model snapshot for lesson 02.
// Lessons read the snapshot of the API they teach instead of `src/core/particle.ts`, so
// future core refactors never break archived lessons. Add a new snapshot for each lesson.

export interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    age: number;
    lifetime: number;
}

export const GRAVITY = 450;

export function createParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    lifetime: number,
): Particle {
    return { x, y, vx, vy, age: 0, lifetime };
}

export function stepParticle(particle: Particle, dt: number): Particle {
    const vy = particle.vy + GRAVITY * dt;

    return {
        ...particle,
        x: particle.x + particle.vx * dt,
        y: particle.y + vy * dt,
        vy,
        age: particle.age + dt,
    };
}

export function isDead(particle: Particle): boolean {
    return particle.age >= particle.lifetime;
}

export function lifeFraction(particle: Particle): number {
    return Math.min(1, particle.age / particle.lifetime);
}

export function stepParticles(particles: readonly Particle[], dt: number): Particle[] {
    const alive: Particle[] = [];

    for (const particle of particles) {
        const next = stepParticle(particle, dt);

        if (!isDead(next)) {
            alive.push(next);
        }
    }

    return alive;
}
