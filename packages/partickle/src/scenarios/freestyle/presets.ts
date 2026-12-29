import type { PresetDefinition } from '../../core/preset';

export const DEFAULT_PRESET = {
    id: 'nebula',
    label: 'Nébuleuse',
    emitRate: 900,
    forces: { gravity: 0, drag: 0.7, wind: 0 },
    field: { vortex: 0, flow: 0, pointer: 500, radius: 0, scale: 0, speed: 0 },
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

const PRESETS = [DEFAULT_PRESET] as const satisfies PresetDefinition[];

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
