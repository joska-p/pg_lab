// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { InputManager } from './InputManager.ts';
import type { PointerHandler, WheelHandler } from './InputManager.ts';

afterEach(() => {
    vi.restoreAllMocks();
});

describe('InputManager', () => {
    it('dispatches DOM input to each subscription and stops after unsubscribe', () => {
        const canvas = document.createElement('canvas');
        const manager = new InputManager(canvas);
        const onWheel = vi.fn<WheelHandler>();
        const onDown = vi.fn<PointerHandler>();
        const onMove = vi.fn<PointerHandler>();
        const onUp = vi.fn<PointerHandler>();
        const unsubscribeWheel = manager.subscribeWheel(onWheel);
        manager.subscribePointerDown(onDown);
        manager.subscribePointerMove(onMove);
        manager.subscribePointerUp(onUp);

        canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 }));
        canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1 }));
        canvas.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1 }));
        canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
        canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 }));
        canvas.dispatchEvent(new PointerEvent('pointerleave', { pointerId: 1 }));
        canvas.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 1 }));

        expect(onWheel).toHaveBeenCalledTimes(1);
        expect(onDown).toHaveBeenCalledTimes(1);
        expect(onMove).toHaveBeenCalledTimes(1);
        expect(onUp).toHaveBeenCalledTimes(4);

        unsubscribeWheel();
        canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 }));
        expect(onWheel).toHaveBeenCalledTimes(1);

        manager.dispose();
    });

    it('detaches every DOM listener on dispose', () => {
        const canvas = document.createElement('canvas');
        const manager = new InputManager(canvas);
        const onWheel = vi.fn<WheelHandler>();
        const onDown = vi.fn<PointerHandler>();
        manager.subscribeWheel(onWheel);
        manager.subscribePointerDown(onDown);

        manager.dispose();
        canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 }));
        canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1 }));

        expect(onWheel).not.toHaveBeenCalled();
        expect(onDown).not.toHaveBeenCalled();
    });
});
