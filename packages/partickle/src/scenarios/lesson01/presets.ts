import type { PresetDefinition } from '../../core/preset';

export const DEFAULT_PRESET = {
    id: 'nebula',
    label: 'Nébuleuse',
    emitRate: 900,
    forces: { gravity: 0, drag: 0.7, wind: 0 },
    emitter: {
        angle: 0,
        spread: Math.PI * 2,
        speed: { min: 30, max: 130 },
        lifetime: { min: 2.2, max: 3.8 },
        originSpreadX: 48,
    },
    originY: 0.5,
    stops: [
        { r: 235, g: 245, b: 255 },
        { r: 125, g: 205, b: 255 },
        { r: 130, g: 100, b: 235 },
    ],
    startRadius: 10,
    endRadius: 22,
    peakAlpha: 0.32,
    blendMode: 'lighter',
    background: '#0a0d16',
    trail: 0.42,
} as const satisfies PresetDefinition;

const PRESETS = [
    DEFAULT_PRESET,
    {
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
        trail: 0.28,
    },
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
        trail: 0.45,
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
        trail: 0.55,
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
        trail: 0.35,
    },
] as const satisfies PresetDefinition[];

export type Preset = (typeof PRESETS)[number];
export type PresetId = Preset['id'];

const presetById = new Map<string, Preset>(PRESETS.map((preset) => [preset.id, preset]));

export function getPreset(id: string): Preset {
    return presetById.get(id) ?? DEFAULT_PRESET;
}

export const presetOptions = PRESETS.map(({ id, label }) => ({
    value: id,
    label,
}));
