// Frozen model snapshot for lesson 11.
// Lessons read the snapshot of the API they teach instead of `src/`, so future
// refactors never break archived lessons. Add a new snapshot for each lesson.

export interface Point {
    readonly x: number;
    readonly y: number;
}

export interface ForceField {
    readonly vortex: number;
    readonly flow: number;
    readonly pointer: number;
    readonly radius: number;
    readonly scale: number;
    readonly speed: number;
}

export const NO_FORCE_FIELD: ForceField = {
    vortex: 0,
    flow: 0,
    pointer: 0,
    radius: 220,
    scale: 0.008,
    speed: 1.4,
};

export interface ForceFieldContext {
    readonly time: number;
    readonly pointer: Point | null;
    readonly center: Point;
}

export function sampleForceField(
    field: ForceField,
    x: number,
    y: number,
    context: ForceFieldContext,
): Point {
    let fx = 0;
    let fy = 0;

    if (field.vortex !== 0) {
        const dx = x - context.center.x;
        const dy = y - context.center.y;
        const distance = Math.hypot(dx, dy);
        const falloff = Math.max(0, 1 - distance / Math.max(field.radius, 1));
        const factor = (field.vortex * falloff * falloff) / Math.max(distance, 1);

        fx += -dy * factor;
        fy += dx * factor;
    }

    if (field.flow !== 0) {
        const a = x * field.scale + context.time * field.speed;
        const b = y * field.scale + context.time * field.speed * 0.7;

        fx += -field.flow * Math.sin(a) * Math.sin(b);
        fy += -field.flow * Math.cos(a) * Math.cos(b);
    }

    if (field.pointer !== 0 && context.pointer !== null) {
        const dx = context.pointer.x - x;
        const dy = context.pointer.y - y;
        const distance = Math.hypot(dx, dy);
        const falloff = Math.max(0, 1 - distance / Math.max(field.radius, 1));
        const factor = (field.pointer * falloff * falloff) / Math.max(distance, 1);

        fx += dx * factor;
        fy += dy * factor;
    }

    return { x: fx, y: fy };
}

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

export const DEFAULT_FORCES: ParticleForces = { gravity: 450, drag: 0, wind: 0 };

export interface FieldStep {
    readonly field: ForceField;
    readonly context: ForceFieldContext;
}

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
    return Math.min(1, particle.age / particle.lifetime);
}

export function stepParticles(
    particles: readonly Particle[],
    dt: number,
    forces: ParticleForces = DEFAULT_FORCES,
    fieldStep?: FieldStep,
): Particle[] {
    const alive: Particle[] = [];

    for (const particle of particles) {
        const next = stepParticle(particle, dt, forces, fieldStep);

        if (!isDead(next)) {
            alive.push(next);
        }
    }

    return alive;
}

export interface Range {
    readonly min: number;
    readonly max: number;
}

export interface EmitterConfig {
    readonly angle: number;
    readonly spread: number;
    readonly speed: Range;
    readonly lifetime: Range;
    readonly originSpreadX: number;
}

export interface PresetDefinition<TId extends string = string> {
    readonly id: TId;
    readonly label: string;
    readonly emitRate: number;
    readonly forces: Required<ParticleForces>;
    readonly emitter: EmitterConfig;
    readonly field?: Partial<ForceField>;
    readonly originY: number;
    readonly stops: readonly { readonly r: number; readonly g: number; readonly b: number }[];
    readonly startRadius: number;
    readonly endRadius: number;
    readonly peakAlpha: number;
    readonly blendMode: 'lighter' | 'source-over';
    readonly background: string;
    readonly trail?: number;
}

export function trailFade(dt: number, persistence: number): number {
    return persistence > 0 ? Math.exp(-dt / persistence) : 0;
}

export interface ParticleOverrides {
    readonly emitRate?: number;
    readonly forces?: Partial<ParticleForces>;
    readonly field?: Partial<ForceField>;
    readonly trail?: number;
    readonly pointer?: Point | null;
}

export interface ResolvedParticleFields {
    readonly emitRate: number;
    readonly forces: Required<ParticleForces>;
    readonly field: ForceField;
    readonly trail: number;
}

export function resolveParticleFields(
    preset: PresetDefinition,
    overrides: ParticleOverrides = {},
): ResolvedParticleFields {
    return {
        emitRate: overrides.emitRate ?? preset.emitRate,
        forces: {
            gravity: overrides.forces?.gravity ?? preset.forces.gravity,
            drag: overrides.forces?.drag ?? preset.forces.drag,
            wind: overrides.forces?.wind ?? preset.forces.wind,
        },
        field: {
            ...NO_FORCE_FIELD,
            ...preset.field,
            ...overrides.field,
        },
        trail: overrides.trail ?? preset.trail ?? 0,
    };
}

export interface Rgb {
    readonly r: number;
    readonly g: number;
    readonly b: number;
}

export function clamp01(value: number): number {
    return Math.max(0, Math.min(1, value));
}

export function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}

export function rgbToCss(color: Rgb, alpha = 1): string {
    return `rgba(${color.r}, ${color.g}, ${color.b}, ${clamp01(alpha)})`;
}

export function hexToRgb(hex: string): Rgb {
    const normalized = hex.trim().replace(/^#/u, '');
    const value = Number.parseInt(normalized, 16);

    return {
        r: (value >> 16) & 0xff,
        g: (value >> 8) & 0xff,
        b: value & 0xff,
    };
}

export function sampleGradient(stops: readonly Rgb[], t: number): Rgb {
    const first = stops[0] ?? { r: 255, g: 255, b: 255 };

    if (stops.length <= 1) {
        return first;
    }

    const scaled = clamp01(t) * (stops.length - 1);
    const index = Math.min(Math.floor(scaled), stops.length - 2);
    const from = stops[index] ?? first;
    const to = stops[index + 1] ?? from;
    const k = scaled - index;

    return {
        r: Math.round(lerp(from.r, to.r, k)),
        g: Math.round(lerp(from.g, to.g, k)),
        b: Math.round(lerp(from.b, to.b, k)),
    };
}

export function paletteIndex(t: number, size: number): number {
    if (size <= 1) {
        return 0;
    }

    return Math.min(size - 1, Math.floor(clamp01(t) * size));
}
