import type { NoiseForceConfig } from './noise';
import { sampleNoiseForce } from './noise';
import type { Point, Viewport } from './types';

export const DEFAULT_FORCE_RADIUS = 220;
export const DEFAULT_FLOW_SCALE = 0.008;
export const DEFAULT_FLOW_SPEED = 1.4;
export const DEFAULT_NOISE_SCALE = 0.0032;
export const DEFAULT_NOISE_SPEED = 0.22;

export type ForceSource =
    | {
          readonly kind: 'vortex';
          readonly strength: number;
          readonly radius: number;
      }
    | {
          readonly kind: 'flow';
          readonly strength: number;
          readonly scale: number;
          readonly speed: number;
      }
    | ({
          readonly kind: 'noise';
      } & NoiseForceConfig)
    | {
          readonly kind: 'pointer';
          readonly strength: number;
          readonly radius: number;
      };

export type ForceField = readonly ForceSource[];

export const NO_FORCE_FIELD: ForceField = [];

export interface ForceFieldContext {
    readonly time: number;
    readonly pointer: Point | null;
    readonly center: Point;
    readonly viewport: Viewport;
}

export function sampleForceField(
    field: ForceField,
    x: number,
    y: number,
    context: ForceFieldContext,
): Point {
    let fx = 0;
    let fy = 0;

    for (const source of field) {
        if (source.kind === 'vortex') {
            if (source.strength === 0) {
                continue;
            }

            const dx = x - context.center.x;
            const dy = y - context.center.y;
            const distance = Math.hypot(dx, dy);
            const falloff = Math.max(0, 1 - distance / Math.max(source.radius, 1));
            const factor = (source.strength * falloff * falloff) / Math.max(distance, 1);

            fx += -dy * factor;
            fy += dx * factor;
        } else if (source.kind === 'flow') {
            if (source.strength === 0) {
                continue;
            }

            const a = x * source.scale + context.time * source.speed;
            const b = y * source.scale + context.time * source.speed * 0.7;

            fx += -source.strength * Math.sin(a) * Math.sin(b);
            fy += -source.strength * Math.cos(a) * Math.cos(b);
        } else if (source.kind === 'noise') {
            if (source.strength === 0) {
                continue;
            }

            const force = sampleNoiseForce(x, y, context.time, source);

            fx += force.x;
            fy += force.y;
        } else if (source.kind === 'pointer') {
            if (source.strength === 0 || context.pointer === null) {
                continue;
            }

            const dx = context.pointer.x - x;
            const dy = context.pointer.y - y;
            const distance = Math.hypot(dx, dy);
            const falloff = Math.max(0, 1 - distance / Math.max(source.radius, 1));
            const factor = (source.strength * falloff * falloff) / Math.max(distance, 1);

            fx += dx * factor;
            fy += dy * factor;
        }
    }

    return { x: fx, y: fy };
}
