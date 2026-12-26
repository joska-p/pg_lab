import type { Rgb } from '../../core/color';
import type { EmitterConfig } from '../../core/emitter';
import type { ParticleForces } from '../../core/particle';

export interface EffectEntryDefinition<TId extends string = string> {
    readonly id: TId;
    readonly label: string;
    readonly emitRate: number;
    readonly forces: Required<ParticleForces>;
    readonly emitter: EmitterConfig;
    readonly stops: readonly Rgb[];
    readonly startRadius: number;
    readonly endRadius: number;
    readonly peakAlpha: number;
    readonly blendMode: GlobalCompositeOperation;
    readonly background: string;
}

export const DEFAULT_EFFECT_ENTRY = {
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
} as const satisfies EffectEntryDefinition;

const EFFECT_ENTRIES = [
    DEFAULT_EFFECT_ENTRY,
    {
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
    {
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
] as const satisfies EffectEntryDefinition[];

export type EffectEntry = (typeof EFFECT_ENTRIES)[number];
export type EffectEntryId = EffectEntry['id'];

const effectEntryById = new Map<string, EffectEntry>(
    EFFECT_ENTRIES.map((entry) => [entry.id, entry]),
);

export function getEffectEntry(id: string): EffectEntry {
    return effectEntryById.get(id) ?? DEFAULT_EFFECT_ENTRY;
}

export const effectOptions = EFFECT_ENTRIES.map(({ id, label }) => ({
    value: id,
    label,
}));
