import { createCanvas2DRenderer } from './canvas2d/canvas2DRenderer';
import type { RendererKind } from './types';
import { createWebGLRenderer } from './webgl/webglRenderer';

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
