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
    let { x, y, vy, age } = particle;
    const { vx } = particle;

    // 1. accélération → vitesse (on met la vitesse à jour d'abord)
    vy += GRAVITY * dt;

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

export function stepParticles(particles: readonly Particle[], dt: number): Particle[] {
    const alive: Particle[] = [];

    for (const particle of particles) {
        const next = stepParticle(particle, dt);

        if (!isDead(particle)) {
            alive.push(next);
        }
    }

    return alive;
}
