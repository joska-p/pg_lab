import { describe, expect, it, vi } from 'vite-plus/test';

import { Pointer } from './Pointer.ts';

describe('Pointer', () => {
    it('starts absent and neutral, then copies moved client positions', () => {
        const pointer = new Pointer();
        const position = { x: 1, y: 2 };

        expect(pointer.position).toEqual({ x: 0, y: 0 });
        expect(pointer.previousPosition).toEqual({ x: 0, y: 0 });
        expect(pointer.pressed).toBe(false);
        expect(pointer.present).toBe(false);

        pointer.move(position);
        position.x = 99;
        expect(pointer.position).toEqual({ x: 1, y: 2 });
        expect(pointer.present).toBe(true);
    });

    it('retains the previous frame position until endFrame', () => {
        const pointer = new Pointer();
        pointer.move({ x: 1, y: 1 });
        pointer.endFrame();
        pointer.move({ x: 3, y: 4 });

        expect(pointer.position).toEqual({ x: 3, y: 4 });
        expect(pointer.previousPosition).toEqual({ x: 1, y: 1 });

        pointer.endFrame();
        expect(pointer.previousPosition).toEqual({ x: 3, y: 4 });
    });

    it('starts a stroke at the press position and releases idempotently', () => {
        const pointer = new Pointer();
        const listener = vi.fn<() => void>();
        pointer.subscribe(listener);
        pointer.move({ x: 8, y: 9 });

        pointer.press({ x: 2, y: 3 });
        expect(pointer.position).toEqual({ x: 2, y: 3 });
        expect(pointer.previousPosition).toEqual({ x: 2, y: 3 });
        expect(pointer.pressed).toBe(true);

        pointer.release();
        pointer.release();
        expect(pointer.pressed).toBe(false);
        expect(listener).toHaveBeenCalledTimes(3);
    });

    it('deduplicates moves only when position and presence are unchanged', () => {
        const pointer = new Pointer();
        const listener = vi.fn<() => void>();
        const unsubscribe = pointer.subscribe(listener);

        pointer.move({ x: 0, y: 0 });
        expect(listener).toHaveBeenCalledTimes(1);
        pointer.move({ x: 0, y: 0 });
        expect(listener).toHaveBeenCalledTimes(1);

        pointer.move({ x: 1, y: 0 });
        expect(listener).toHaveBeenCalledTimes(2);
        unsubscribe();
        pointer.move({ x: 2, y: 0 });
        expect(listener).toHaveBeenCalledTimes(2);
    });

    it('clears presence on leave without clearing client history or pressed state', () => {
        const pointer = new Pointer();
        pointer.press({ x: 10, y: 20 });
        pointer.move({ x: 30, y: 40 });

        pointer.leave();

        expect(pointer.present).toBe(false);
        expect(pointer.pressed).toBe(true);
        expect(pointer.position).toEqual({ x: 30, y: 40 });
        expect(pointer.previousPosition).toEqual({ x: 10, y: 20 });
    });
});
