import type { PresetDefinition } from '../../core/preset';

export const NOISE_FIELD_PRESET = {
    id: 'noise-field',
    label: 'Champ de bruit',
    emitRate: 0,
    forces: { gravity: 0, drag: 0, wind: 0 },
    emitter: {
        angle: 0,
        spread: 0,
        speed: { min: 0, max: 0 },
        lifetime: { min: 1000000, max: 2000000 },
        originSpreadX: 0,
    },
    originY: 0.5,
    stops: [
        { r: 240, g: 250, b: 255 },
        { r: 140, g: 220, b: 255 },
        { r: 120, g: 130, b: 255 },
        { r: 190, g: 110, b: 240 },
    ],
    startRadius: 11,
    endRadius: 3,
    peakAlpha: 0.55,
    blendMode: 'lighter',
    background: '#060912',
    trail: 0.65,
} as const satisfies PresetDefinition;
