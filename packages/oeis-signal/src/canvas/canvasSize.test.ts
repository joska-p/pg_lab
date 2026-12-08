import { describe, expect, it } from 'vite-plus/test';

import { applyCanvasSize, measureCanvas, resolveDpr } from './canvasSize';

function fakeCanvas(width: number, height: number): HTMLCanvasElement {
    return {
        getBoundingClientRect: () => ({ width, height }),
        width: 0,
        height: 0,
    } as unknown as HTMLCanvasElement;
}

describe('resolveDpr', () => {
    it('prefers an explicit ratio', () => {
        expect(resolveDpr(3)).toBe(3);
    });

    it('falls back to 1 without a window', () => {
        expect(resolveDpr()).toBe(1);
    });
});

describe('measureCanvas', () => {
    it('keeps CSS pixels for layout and rounds the backing store', () => {
        const canvas = fakeCanvas(100.4, 50.2);

        expect(measureCanvas(canvas, 2)).toEqual({
            width: 100.4,
            height: 50.2,
            deviceWidth: 201,
            deviceHeight: 100,
            dpr: 2,
        });
    });
});

describe('applyCanvasSize', () => {
    it('writes the backing-store size only when it changes', () => {
        const writes: string[] = [];
        let width = 0;
        let height = 0;
        const canvas = {
            get width() {
                return width;
            },
            set width(value: number) {
                writes.push(`width:${value}`);
                width = value;
            },
            get height() {
                return height;
            },
            set height(value: number) {
                writes.push(`height:${value}`);
                height = value;
            },
        } as unknown as HTMLCanvasElement;

        const size = { width: 10, height: 20, deviceWidth: 20, deviceHeight: 40, dpr: 2 };

        applyCanvasSize(canvas, size);
        expect(writes).toEqual(['width:20', 'height:40']);

        writes.length = 0;
        applyCanvasSize(canvas, size);
        expect(writes).toEqual([]);
    });
});
