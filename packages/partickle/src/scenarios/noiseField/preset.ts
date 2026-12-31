import type { PresetDefinition } from '../../core/preset';

export const NOISE_FIELD_PRESET = {
    id: 'noise-field',
    label: 'Champ de bruit',
    emitRate: 0,
    forces: { gravity: 0, drag: 0, wind: 0 },
    emitter: {
        angle: 0,
        spread: Math.PI * 2,
        speed: { min: 25, max: 150 },
        lifetime: { min: 1.6, max: 3.8 },
        originSpreadX: 0,
    },
    originY: 0.5,
    lifecycle: 'persistent',
    capacity: 6000,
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
