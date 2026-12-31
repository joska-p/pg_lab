import type { ForceField, ForceFieldContext } from './forceField';
import { sampleForceField } from './forceField';
import type { Viewport } from './types';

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

export type ParticleLifecycle = 'timed' | 'persistent';

/**
 * A pure predicate deciding whether a stepped particle should be removed. The default timed culler
 * removes particles that reached the end of their lifetime; a viewport culler keeps particles alive
 * until they leave the visible area.
 */
export type ParticleCull = (particle: Particle, viewport: Viewport) => boolean;

export interface FieldStep {
    readonly field: ForceField;
    readonly context: ForceFieldContext;
}

export const GRAVITY = 450;
export const DRAG = 0;
export const DEFAULT_FORCES: ParticleForces = { gravity: GRAVITY, drag: DRAG };

const UNBOUNDED_VIEWPORT: Viewport = { width: Number.MAX_VALUE, height: Number.MAX_VALUE };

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
    fieldStep?: FieldStep,
): Particle {
    const { gravity, drag, wind = 0 } = forces;
    const damping = Math.exp(-drag * dt);
    let ax = wind;
    let ay = gravity;

    if (fieldStep !== undefined) {
        const force = sampleForceField(fieldStep.field, particle.x, particle.y, fieldStep.context);

        ax += force.x;
        ay += force.y;
    }

    const vx = particle.vx * damping + ax * dt;
    const vy = particle.vy * damping + ay * dt;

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
    if (particle.lifetime <= 0) {
        return 1;
    }

    return Math.min(1, particle.age / particle.lifetime);
}

// Midpoint of the life envelope: peak alpha and middle color/radius, without an age fade.
const PERSISTENT_APPEARANCE_FRACTION = 0.5;

export function appearanceFraction(
    particle: Particle,
    lifecycle: ParticleLifecycle = 'timed',
): number {
    if (lifecycle === 'persistent') {
        return PERSISTENT_APPEARANCE_FRACTION;
    }

    return lifeFraction(particle);
}

export function isTimedDead(particle: Particle, _viewport: Viewport): boolean {
    return isDead(particle);
}

export function isParticleOutside(particle: Particle, viewport: Viewport): boolean {
    return (
        particle.x < 0 ||
        particle.y < 0 ||
        particle.x > viewport.width ||
        particle.y > viewport.height
    );
}

export function cullForLifecycle(lifecycle: ParticleLifecycle): ParticleCull {
    return lifecycle === 'persistent' ? isParticleOutside : isTimedDead;
}

export function stepParticles(
    particles: readonly Particle[],
    dt: number,
    forces: ParticleForces = DEFAULT_FORCES,
    fieldStep?: FieldStep,
    cull: ParticleCull = isTimedDead,
    viewport: Viewport = UNBOUNDED_VIEWPORT,
): Particle[] {
    const alive: Particle[] = [];

    for (const particle of particles) {
        const next = stepParticle(particle, dt, forces, fieldStep);

        if (!cull(next, viewport)) {
            alive.push(next);
        }
    }

    return alive;
}
