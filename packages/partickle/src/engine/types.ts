import type { ParticleOverrides, PresetDefinition } from '../core/preset';
import type { Point, Viewport } from '../core/types';

export type EngineKind = 'cpu' | 'gpu';

export interface EngineStats {
    particles: number;
    capacity: number | null;
}

export interface ParticleEngine {
    resize: (width: number, height: number, dpr: number) => void;
    setPreset: (preset: PresetDefinition) => void;
    advance: (dt: number, viewport: Viewport, overrides?: ParticleOverrides) => number;
    burst: (origin: Point, count: number, overrides?: ParticleOverrides) => void;
    draw: () => void;
    dispose: () => void;
    getStats: () => EngineStats;
}
