// Frozen model snapshot for lesson 05.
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

export interface ParticleForces {
    readonly gravity: number;
    readonly drag: number;
}

export interface Rgb {
    readonly r: number;
    readonly g: number;
    readonly b: number;
}

export const DEFAULT_FORCES: ParticleForces = { gravity: 450, drag: 0 };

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
    const damping = Math.exp(-forces.drag * dt);
    const vx = particle.vx * damping;
    const vy = particle.vy * damping + forces.gravity * dt;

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

export function clamp01(value: number): number {
    return Math.max(0, Math.min(1, value));
}

export function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}

export function lerpRgb(from: Rgb, to: Rgb, t: number): Rgb {
    const k = clamp01(t);

    return {
        r: Math.round(lerp(from.r, to.r, k)),
        g: Math.round(lerp(from.g, to.g, k)),
        b: Math.round(lerp(from.b, to.b, k)),
    };
}

const WHITE: Rgb = { r: 255, g: 255, b: 255 };

export function sampleGradient(stops: readonly Rgb[], t: number): Rgb {
    const first = stops[0];

    if (first === undefined) {
        return WHITE;
    }

    if (stops.length === 1) {
        return first;
    }

    const scaled = clamp01(t) * (stops.length - 1);
    const index = Math.min(Math.floor(scaled), stops.length - 2);
    const from = stops[index] ?? first;
    const to = stops[index + 1] ?? from;

    return lerpRgb(from, to, scaled - index);
}

export function rgbToCss(color: Rgb, alpha = 1): string {
    return `rgba(${color.r}, ${color.g}, ${color.b}, ${clamp01(alpha)})`;
}

export function paletteIndex(t: number, size: number): number {
    if (size <= 1) {
        return 0;
    }

    return Math.min(size - 1, Math.floor(clamp01(t) * size));
}
