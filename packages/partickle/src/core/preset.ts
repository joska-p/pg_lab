import type { Rgb } from './color';
import type { EmitterConfig } from './emitter';
import type { ParticleForces } from './particle';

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
    readonly blendMode: GlobalCompositeOperation;
    readonly background: string;
}
