import type { Rgb } from '../core/color';
import type { Particle } from '../core/particle';
import type { PresetDefinition } from '../core/preset';

export type RendererKind = 'canvas2d' | 'webgl';

export interface ParticleRenderer {
    resize: (width: number, height: number, dpr: number) => void;
    setPreset: (preset: PresetDefinition) => void;
    draw: (particles: readonly Particle[], dt: number, trail: number) => void;
    dispose: () => void;
}

export interface TrailTarget {
    resize: (pixelWidth: number, pixelHeight: number) => void;
    begin: (fade: number, background: Rgb) => void;
    present: () => void;
    dispose: () => void;
}
