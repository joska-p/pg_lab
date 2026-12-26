// Frozen model snapshot for lesson 09.
// Lessons read the snapshot of the API they teach instead of `src/core/`, so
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
    readonly wind?: number;
}

export interface Rgb {
    readonly r: number;
    readonly g: number;
    readonly b: number;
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

export type BlendMode = 'lighter' | 'source-over';
export type EffectPresetId = 'fire' | 'smoke' | 'sparks' | 'inferno';
export type RendererKind = 'canvas2d' | 'webgl';
export type EngineKind = 'cpu' | 'gpu';

export interface EffectPresetDefinition<TId extends string = string> {
    readonly id: TId;
    readonly label: string;
    readonly emitRate: number;
    readonly forces: Required<ParticleForces>;
    readonly emitter: EmitterConfig;
    readonly originY: number;
    readonly stops: readonly Rgb[];
    readonly startRadius: number;
    readonly endRadius: number;
    readonly peakAlpha: number;
    readonly blendMode: BlendMode;
    readonly background: string;
}

export interface Viewport {
    readonly width: number;
    readonly height: number;
}

export interface ParticleSystem {
    readonly particles: readonly Particle[];
    advance: (
        dt: number,
        preset: EffectPresetDefinition,
        viewport: Viewport,
        wind?: number,
    ) => void;
    reset: () => void;
}

export interface ParticleRenderer {
    resize: (width: number, height: number, dpr: number) => void;
    setPreset: (preset: EffectPresetDefinition) => void;
    draw: (particles: readonly Particle[]) => void;
    dispose: () => void;
}

export interface ParticleEngine {
    resize: (width: number, height: number, dpr: number) => void;
    setPreset: (preset: EffectPresetDefinition) => void;
    advance: (
        dt: number,
        preset: EffectPresetDefinition,
        viewport: Viewport,
        wind?: number,
    ) => void;
    draw: () => void;
    dispose: () => void;
}

export const DEFAULT_FORCES: ParticleForces = { gravity: 450, drag: 0, wind: 0 };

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

export function clamp01(value: number): number {
    return Math.max(0, Math.min(1, value));
}

export function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}

export function randomInRange(range: Range, t: number): number {
    return lerp(range.min, range.max, clamp01(t));
}

export function spawnFromEmitter(
    originX: number,
    originY: number,
    emitter: EmitterConfig,
    rand: () => number,
): Particle {
    const x = originX + (rand() - 0.5) * emitter.originSpreadX;
    const angle = emitter.angle + (rand() - 0.5) * emitter.spread;
    const speed = randomInRange(emitter.speed, rand());
    const lifetime = randomInRange(emitter.lifetime, rand());

    return createParticle(x, originY, Math.cos(angle) * speed, Math.sin(angle) * speed, lifetime);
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

export function hexToRgb(hex: string): Rgb {
    const normalized = hex.trim().replace(/^#/u, '');
    const expanded =
        normalized.length === 3
            ? normalized
                  .split('')
                  .map((char) => char + char)
                  .join('')
            : normalized;

    if (!/^[0-9a-f]{6}$/iu.test(expanded)) {
        throw new Error(`Couleur hex invalide : ${hex}`);
    }

    const value = Number.parseInt(expanded, 16);

    return {
        r: (value >> 16) & 0xff,
        g: (value >> 8) & 0xff,
        b: value & 0xff,
    };
}

export function paletteIndex(t: number, size: number): number {
    if (size <= 1) {
        return 0;
    }

    return Math.min(size - 1, Math.floor(clamp01(t) * size));
}

export function createParticleSystem(rand: () => number): ParticleSystem {
    let particles: Particle[] = [];
    let emitAccumulator = 0;

    return {
        get particles() {
            return particles;
        },
        advance(dt, preset, viewport, wind) {
            emitAccumulator += preset.emitRate * dt;

            while (emitAccumulator >= 1) {
                const originX = viewport.width * 0.5;
                const originY = viewport.height * preset.originY;

                particles.push(spawnFromEmitter(originX, originY, preset.emitter, rand));
                emitAccumulator -= 1;
            }

            particles = stepParticles(particles, dt, {
                ...preset.forces,
                wind: wind ?? preset.forces.wind,
            });
        },
        reset() {
            particles = [];
            emitAccumulator = 0;
        },
    };
}

export const EFFECT_PRESETS: Record<EffectPresetId, EffectPresetDefinition<EffectPresetId>> = {
    fire: {
        id: 'fire',
        label: 'Feu',
        emitRate: 130,
        forces: { gravity: -115, drag: 1.8, wind: 0 },
        emitter: {
            angle: -Math.PI / 2,
            spread: Math.PI / 5,
            speed: { min: 130, max: 255 },
            lifetime: { min: 0.9, max: 1.7 },
            originSpreadX: 28,
        },
        originY: 0.86,
        stops: [
            { r: 255, g: 244, b: 190 },
            { r: 255, g: 138, b: 28 },
            { r: 189, g: 40, b: 16 },
        ],
        startRadius: 28,
        endRadius: 10,
        peakAlpha: 0.45,
        blendMode: 'lighter',
        background: '#12100e',
    },
    smoke: {
        id: 'smoke',
        label: 'Fumée',
        emitRate: 45,
        forces: { gravity: -55, drag: 1.4, wind: 28 },
        emitter: {
            angle: -Math.PI / 2,
            spread: Math.PI / 4,
            speed: { min: 65, max: 135 },
            lifetime: { min: 2, max: 3.4 },
            originSpreadX: 22,
        },
        originY: 0.86,
        stops: [
            { r: 195, g: 190, b: 182 },
            { r: 135, g: 130, b: 124 },
            { r: 78, g: 75, b: 72 },
        ],
        startRadius: 14,
        endRadius: 48,
        peakAlpha: 0.24,
        blendMode: 'source-over',
        background: '#17191d',
    },
    sparks: {
        id: 'sparks',
        label: 'Étincelles',
        emitRate: 110,
        forces: { gravity: 420, drag: 0.55, wind: 0 },
        emitter: {
            angle: -Math.PI / 2,
            spread: Math.PI / 2.2,
            speed: { min: 240, max: 430 },
            lifetime: { min: 0.65, max: 1.25 },
            originSpreadX: 10,
        },
        originY: 0.8,
        stops: [
            { r: 255, g: 252, b: 220 },
            { r: 255, g: 186, b: 64 },
            { r: 215, g: 75, b: 18 },
        ],
        startRadius: 9,
        endRadius: 3,
        peakAlpha: 0.9,
        blendMode: 'lighter',
        background: '#100d0b',
    },
    inferno: {
        id: 'inferno',
        label: 'Brasier',
        emitRate: 48000,
        forces: { gravity: -95, drag: 1.9, wind: 0 },
        emitter: {
            angle: -Math.PI / 2,
            spread: Math.PI / 3,
            speed: { min: 140, max: 320 },
            lifetime: { min: 0.6, max: 1.1 },
            originSpreadX: 96,
        },
        originY: 0.86,
        stops: [
            { r: 255, g: 244, b: 190 },
            { r: 255, g: 144, b: 110 },
            { r: 255, g: 138, b: 28 },
            { r: 189, g: 40, b: 16 },
        ],
        startRadius: 22,
        endRadius: 7,
        peakAlpha: 0.4,
        blendMode: 'lighter',
        background: '#12100e',
    },
};
