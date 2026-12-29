import type { Rgb } from './color';
import type { EmitterConfig } from './emitter';
import type { ForceField } from './forceField';
import { NO_FORCE_FIELD } from './forceField';
import type { ParticleForces } from './particle';
import type { Point } from './types';

type BlendMode = 'lighter' | 'source-over';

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
