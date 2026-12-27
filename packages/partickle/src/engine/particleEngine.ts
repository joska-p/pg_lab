import type { ParticleOverrides, PresetDefinition } from '../core/preset';
import type { Viewport } from '../runtime/particleSystem';

export type EngineKind = 'cpu' | 'gpu';

export interface EngineStats {
    particles: number;
    capacity: number | null;
}

export interface ParticleEngine {
    resize: (width: number, height: number, dpr: number) => void;
    setPreset: (preset: PresetDefinition) => void;
    advance: (dt: number, viewport: Viewport, overrides?: ParticleOverrides) => void;
    draw: () => void;
    dispose: () => void;
    getStats: () => EngineStats;
}
