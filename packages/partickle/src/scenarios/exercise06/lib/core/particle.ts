export interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    age: number;
    lifetime: number;
}

export interface ParticleForces {
    readonly gravity: number;
    readonly drag: number;
    readonly wind?: number;
}

export const GRAVITY = 450;
export const DRAG = 0;
export const DEFAULT_FORCES: ParticleForces = { gravity: GRAVITY, drag: DRAG, wind: 0 };

export function createParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    lifetime: number,
): Particle {
    return { x, y, vx, vy, age: 0, lifetime };
}

export function stepParticle(
    particle: Particle,
    dt: number,
    forces: ParticleForces = DEFAULT_FORCES,
): Particle {
    const { gravity, drag, wind = 0 } = forces;
    const damping = Math.exp(-drag * dt);
    const vx = particle.vx * damping + wind * dt;
    const vy = particle.vy * damping + gravity * dt;

    return {
        ...particle,
        x: particle.x + vx * dt,
        y: particle.y + vy * dt,
        vx,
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

export function stepParticles(
    particles: readonly Particle[],
    dt: number,
    forces: ParticleForces = DEFAULT_FORCES,
): Particle[] {
    const alive: Particle[] = [];

    for (const particle of particles) {
        const next = stepParticle(particle, dt, forces);

        if (!isDead(next)) {
            alive.push(next);
        }
    }

    return alive;
}
