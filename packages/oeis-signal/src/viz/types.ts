import type { Signal } from '../core/types';

/** Structural target for 2D canvas visualizers — keeps a Viz runtime-agnostic. */
export interface Canvas2DTarget {
    readonly ctx: CanvasRenderingContext2D;
    readonly width: number;
    readonly height: number;
    readonly dpr: number;
    clear: (color?: string) => void;
}

export interface Viz {
    /** Called every frame — the viz pulls from the signal as it needs. */
    render: (signal: Signal, target: Canvas2DTarget) => void;
}
