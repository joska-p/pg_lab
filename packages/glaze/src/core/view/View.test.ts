import { describe, expect, it, vi } from 'vite-plus/test';

import { View } from './View.ts';

describe('View', () => {
    it.each([
        { center: { x: Number.NaN, y: 0 } },
        { center: { x: 0, y: Number.POSITIVE_INFINITY } },
        { zoom: 0 },
        { zoom: -1 },
        { zoom: Number.NaN },
        { zoom: Number.POSITIVE_INFINITY },
        { maxZoom: 0 },
        { maxZoom: -1 },
        { maxZoom: Number.NaN },
        { maxZoom: Number.POSITIVE_INFINITY },
    ])('rejects invalid initial numeric configuration: %j', (options) => {
        expect(() => new View(options)).toThrow(RangeError);
    });

    it('pans in scene units scaled by the current zoom', () => {
        const view = new View({ zoom: 2 });

        view.panBy(0.5, -0.25);

        expect(view.center).toEqual({ x: 0.25, y: -0.125 });
        expect(view.zoom).toBe(2);
    });

    it('keeps the requested scene point stable while zooming', () => {
        const view = new View();

        view.zoomAt(2, { x: 1, y: -0.5 });

        expect(view.zoom).toBe(2);
        expect(view.center).toEqual({ x: 0.5, y: -0.25 });
    });

    it('caps zoom and resets to a defensive copy of its initial state', () => {
        const initialCenter = { x: 2, y: 3 };
        const view = new View({ center: initialCenter, zoom: 2, maxZoom: 3 });

        initialCenter.x = 99;

        view.zoomAt(4, { x: 0, y: 0 });
        expect(view.zoom).toBe(3);

        view.setCenter(10, 20);
        view.reset();
        expect(view.center).toEqual({ x: 2, y: 3 });
        expect(view.zoom).toBe(2);
    });

    it('ignores zoom and pan no-ops without notifying subscribers', () => {
        const view = new View();
        const listener = vi.fn<() => void>();

        view.subscribe(listener);

        view.panBy(0, 0);
        view.zoomAt(1, { x: 1, y: 1 });
        view.zoomAt(0, { x: 1, y: 1 });
        view.zoomAt(Number.NaN, { x: 1, y: 1 });

        expect(listener).not.toHaveBeenCalled();
        expect(view.center).toEqual({ x: 0, y: 0 });
        expect(view.zoom).toBe(1);
    });

    it('notifies subscribers for changes and stops after unsubscribe', () => {
        const view = new View();
        const listener = vi.fn<() => void>();
        const unsubscribe = view.subscribe(listener);

        view.setCenter(1, 2);
        view.panBy(1, 0);
        view.zoomAt(2, { x: 0, y: 0 });
        view.reset();
        expect(listener).toHaveBeenCalledTimes(4);

        unsubscribe();
        view.setCenter(3, 4);
        expect(listener).toHaveBeenCalledTimes(4);
    });
});
