import type { Signal } from '../core/types';
import type { Canvas2DTarget, Viz } from './types';

export interface PolylineOptions {
    maxTerms?: number;
    termsPerFrame?: number;
    yScale?: number;
    xSpacing?: number;
    color?: string;
    pointRadius?: number;
    lineWidth?: number;
    clearColor?: string;
}

interface Point {
    x: number;
    y: number;
}

function drawLine(
    ctx: CanvasRenderingContext2D,
    points: Point[],
    color: string,
    lineWidth: number,
): void {
    if (points.length < 2) {
        return;
    }

    const [first, ...rest] = points;

    if (!first) {
        return;
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);

    for (const point of rest) {
        ctx.lineTo(point.x, point.y);
    }

    ctx.stroke();
}

function drawPoints(
    ctx: CanvasRenderingContext2D,
    points: Point[],
    color: string,
    lineWidth: number,
    radius: number,
): void {
    if (radius <= 0) {
        return;
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;

    for (const point of points) {
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.stroke();
    }
}

export function createPolylineViz(options: PolylineOptions = {}): Viz {
    const {
        maxTerms = 120,
        termsPerFrame = 1,
        yScale = 1,
        xSpacing = 12,
        color = '#38bdf8',
        pointRadius = 3,
        lineWidth = 2,
        clearColor,
    } = options;

    const terms: number[] = [];
    let activeSignal: Signal | null = null;

    const pullTerms = (signal: Signal): void => {
        for (let i = 0; i < termsPerFrame; i++) {
            if (terms.length >= maxTerms) {
                return;
            }

            const next = signal.next();

            if (next.done) {
                return;
            }

            terms.push(next.value);
        }
    };

    return {
        render(signal: Signal, target: Canvas2DTarget) {
            if (activeSignal !== signal) {
                terms.length = 0;
                activeSignal = signal;
            }

            pullTerms(signal);

            // Explicit render policy for polyline: clear + full redraw.
            target.clear(clearColor);

            if (terms.length === 0) {
                return;
            }

            // Plot from the bottom-left: canvas Y grows downward, so higher terms sit higher.
            const points = terms.map((value, i) => ({
                x: i * xSpacing,
                y: target.height - value * yScale,
            }));

            const { ctx } = target;

            ctx.save();
            drawLine(ctx, points, color, lineWidth);
            drawPoints(ctx, points, color, lineWidth, pointRadius);
            ctx.restore();
        },
    };
}
