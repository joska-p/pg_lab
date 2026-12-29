import type { Rgb } from '../core/color';

export function trailFade(dt: number, persistence: number): number {
    return persistence > 0 ? Math.exp(-dt / persistence) : 0;
}

export interface TrailTarget {
    resize: (pixelWidth: number, pixelHeight: number) => void;
    begin: (fade: number, background: Rgb) => void;
    present: () => void;
    dispose: () => void;
}
