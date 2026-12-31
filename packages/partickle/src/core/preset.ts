import type { Rgb } from './color';
import type { EmitterConfig } from './emitter';
import type { ForceField } from './forceField';
import { NO_FORCE_FIELD } from './forceField';
import type { ParticleForces, ParticleLifecycle } from './particle';
import type { Point } from './types';

type BlendMode = 'lighter' | 'source-over';

const POOL_MARGIN = 1.15;
// Persistent and burst-only presets have no continuous emission rate to derive a bounded pool from.
const DEFAULT_CAPACITY = 4096;

export interface PresetDefinition<TId extends string = string> {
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
    readonly field?: ForceField;
    readonly trail?: number;
    readonly lifecycle?: ParticleLifecycle;
    readonly capacity?: number;
}

export interface ParticleOverrides {
    readonly emitRate?: number;
    readonly forces?: Partial<ParticleForces>;
    readonly field?: ForceField;
    readonly trail?: number;
    readonly pointer?: Point | null;
}

export interface ResolvedParticleFields {
    readonly emitRate: number;
    readonly forces: Required<ParticleForces>;
    readonly field: ForceField;
    readonly trail: number;
    readonly lifecycle: ParticleLifecycle;
    readonly capacity: number;
}

export function resolveLifecycle(preset: PresetDefinition): ParticleLifecycle {
    return preset.lifecycle ?? 'timed';
}

export function computeCapacity(
    preset: PresetDefinition,
    emitRate: number = preset.emitRate,
): number {
    if (preset.capacity !== undefined) {
        return Math.max(1, Math.floor(preset.capacity));
    }

    if (preset.lifecycle === 'persistent' || emitRate <= 0) {
        return DEFAULT_CAPACITY;
    }

    return Math.max(1, Math.ceil(emitRate * preset.emitter.lifetime.max * POOL_MARGIN));
}

export function resolveParticleFields(
    preset: PresetDefinition,
    overrides: ParticleOverrides = {},
): ResolvedParticleFields {
    const emitRate = overrides.emitRate ?? preset.emitRate;

    return {
        emitRate,
        forces: {
            gravity: overrides.forces?.gravity ?? preset.forces.gravity,
            drag: overrides.forces?.drag ?? preset.forces.drag,
            wind: overrides.forces?.wind ?? preset.forces.wind,
        },
        field: overrides.field ?? preset.field ?? NO_FORCE_FIELD,
        trail: overrides.trail ?? preset.trail ?? 0,
        lifecycle: resolveLifecycle(preset),
        capacity: computeCapacity(preset, emitRate),
    };
}
