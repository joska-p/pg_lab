import type { PresetDefinition } from '../../core/preset';

export const DEFAULT_EFFECT_PRESET = {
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
    originY: 0.86,
    startRadius: 28,
    endRadius: 10,
    peakAlpha: 0.45,
    blendMode: 'lighter',
    background: '#12100e',
} as const satisfies PresetDefinition;

const EFFECT_PRESETS = [
    DEFAULT_EFFECT_PRESET,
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
        originY: 0.86,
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
        originY: 0.8,
        startRadius: 9,
        endRadius: 3,
        peakAlpha: 0.9,
        blendMode: 'lighter',
        background: '#100d0b',
    },
    {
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
        stops: [
            { r: 255, g: 244, b: 190 },
            { r: 255, g: 144, b: 110 },
            { r: 255, g: 138, b: 28 },
            { r: 189, g: 40, b: 16 },
        ],
        originY: 0.86,
        startRadius: 22,
        endRadius: 7,
        peakAlpha: 0.4,
        blendMode: 'lighter',
        background: '#12100e',
    },
] as const satisfies PresetDefinition[];

export type EffectPreset = (typeof EFFECT_PRESETS)[number];
export type EffectPresetId = EffectPreset['id'];

const effectPresetById = new Map<string, EffectPreset>(
    EFFECT_PRESETS.map((entry) => [entry.id, entry]),
);

export function getEffectEntry(id: string): EffectPreset {
    return effectPresetById.get(id) ?? DEFAULT_EFFECT_PRESET;
}

export const effectPresetOptions = EFFECT_PRESETS.map(({ id, label }) => ({
    value: id,
    label,
}));
