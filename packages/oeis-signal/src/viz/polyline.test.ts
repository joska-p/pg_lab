import { describe, expect, it } from 'vite-plus/test';

import { createSimpleSignal } from '../core/create-simple-signal';
import { createPolylineViz } from './polyline';
import type { Canvas2DTarget } from './types';

function createFakeTarget(): {
    target: Canvas2DTarget;
    clears: (string | undefined)[];
    drawnPaths: string[];
} {
    const clears: (string | undefined)[] = [];
    const drawnPaths: string[] = [];

    const fakeCtx = {
        strokeStyle: '',
        lineWidth: 1,
        save: () => {},
        restore: () => {},
        beginPath: () => {},
        moveTo: (x: number, y: number) => {
            drawnPaths.push(`M ${x} ${y}`);
        },
        lineTo: (x: number, y: number) => {
            drawnPaths.push(`L ${x} ${y}`);
        },
        arc: (x: number, y: number, r: number) => {
            drawnPaths.push(`A ${x} ${y} ${r}`);
        },
        stroke: () => {
            drawnPaths.push('STROKE');
        },
        clearRect: () => {},
        fillRect: () => {},
    } as unknown as CanvasRenderingContext2D;

    const target: Canvas2DTarget = {
        ctx: fakeCtx,
        width: 800,
        height: 600,
        dpr: 2,
        clear: (color?: string) => {
            clears.push(color);
        },
    };

    return { target, clears, drawnPaths };
}

describe('createPolylineViz', () => {
    it('plots terms from the bottom-left and redraws the whole line each frame', () => {
        const viz = createPolylineViz({
            xSpacing: 10,
            yScale: 2,
            termsPerFrame: 1,
            maxTerms: 10,
            pointRadius: 3,
        });

        const signal = createSimpleSignal((n) => n * 10, { maxTerms: 5 });
        const { target, clears, drawnPaths } = createFakeTarget();

        // Frame 1: term 0 (value 0) sits on the bottom edge.
        viz.render(signal, target);
        expect(clears).toHaveLength(1);
        expect(drawnPaths).toContain('A 0 600 3');
        expect(drawnPaths).not.toContain('M 0 600');

        // Frame 2: term 1 (value 10) is 20px above the bottom.
        drawnPaths.length = 0;
        viz.render(signal, target);
        expect(clears).toHaveLength(2);
        expect(drawnPaths).toContain('M 0 600');
        expect(drawnPaths).toContain('L 10 580');
        expect(drawnPaths).toContain('A 0 600 3');
        expect(drawnPaths).toContain('A 10 580 3');

        // Frame 3: term 2 (value 20) extends the line.
        drawnPaths.length = 0;
        viz.render(signal, target);
        expect(clears).toHaveLength(3);
        expect(drawnPaths).toContain('L 20 560');
    });

    it('resets the term buffer when given a new signal', () => {
        const viz = createPolylineViz({ xSpacing: 5, yScale: 1, termsPerFrame: 1 });
        const signal1 = createSimpleSignal((n) => n, { maxTerms: 5 });
        const signal2 = createSimpleSignal((n) => n + 100, { maxTerms: 5 });
        const { target, drawnPaths } = createFakeTarget();

        viz.render(signal1, target);
        viz.render(signal1, target);

        drawnPaths.length = 0;
        viz.render(signal2, target);

        expect(drawnPaths).toContain('A 0 500 3');
        expect(drawnPaths.some((path) => path.startsWith('L '))).toBe(false);
    });

    it('forwards the clear color to the target', () => {
        const viz = createPolylineViz({ clearColor: 'black' });
        const signal = createSimpleSignal((n) => n, { maxTerms: 5 });
        const { target, clears } = createFakeTarget();

        viz.render(signal, target);

        expect(clears).toEqual(['black']);
    });
});
