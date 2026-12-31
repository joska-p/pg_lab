import { lerp, clamp01 } from './color';
import type { Particle } from './particle';
import { createParticle } from './particle';
import type { Point, Range } from './types';

export interface EmitterConfig {
    readonly angle: number; // radians (-Math.PI / 2 = straight up)
    readonly spread: number; // full cone width in radians
    readonly speed: Range; // px / s
    readonly lifetime: Range; // seconds
    readonly originSpreadX: number; // horizontal spawn width in px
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

export function spawnBurst(
    origin: Point,
    emitter: EmitterConfig,
    count: number,
    rand: () => number,
): Particle[] {
    const spawnCount = Math.max(0, Math.floor(count));
    const particles: Particle[] = [];

    for (let index = 0; index < spawnCount; index += 1) {
        particles.push(spawnFromEmitter(origin.x, origin.y, emitter, rand));
    }

    return particles;
}
