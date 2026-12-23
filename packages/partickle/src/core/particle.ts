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
}

export const GRAVITY = 450;
export const DRAG = 0;
export const DEFAULT_FORCES: ParticleForces = { gravity: GRAVITY, drag: DRAG };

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
    let { x, y, vy, age } = particle;
    const { vx } = particle;
    const { gravity, drag } = forces;

    const damping = Math.exp(-drag * dt);

    // 1. accélération → vitesse (on met la vitesse à jour d'abord)
    vy = vy * damping + gravity * dt;

    // 2. vitesse → position (avec la nouvelle vitesse)
    x += vx * dt;
    y += vy * dt;

    // 3. horloge de la particule
    age += dt;

    return { ...particle, x, y, vx, vy, age };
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
