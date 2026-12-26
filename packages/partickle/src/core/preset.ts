import type { Rgb } from './color';
import type { EmitterConfig } from './emitter';
import type { ParticleForces } from './particle';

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
}

export interface ParticleOverrides {
    readonly emitRate?: number;
    readonly forces?: Partial<ParticleForces>;
}

export interface ResolvedParticleFields {
    readonly emitRate: number;
    readonly forces: Required<ParticleForces>;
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
    };
}
