import type { Particle } from '../core/particle';
import type { PresetDefinition } from '../core/preset';
import { createCanvas2DRenderer } from './2d/canvas2DRenderer';
import { createWebGLRenderer } from './webgl/webglRenderer';

export type RendererKind = 'canvas2d' | 'webgl';

export interface ParticleRenderer {
    resize: (width: number, height: number, dpr: number) => void;
    setPreset: (preset: PresetDefinition) => void;
    draw: (particles: readonly Particle[], dt: number, trail: number) => void;
    dispose: () => void;
}

export function createRenderer(kind: RendererKind) {
    switch (kind) {
        case 'canvas2d': {
            return (canvas: HTMLCanvasElement) => createCanvas2DRenderer(canvas);
        }
        case 'webgl': {
            return (canvas: HTMLCanvasElement) => createWebGLRenderer(canvas);
        }
        default: {
            return (canvas: HTMLCanvasElement) => createCanvas2DRenderer(canvas);
        }
    }
}
