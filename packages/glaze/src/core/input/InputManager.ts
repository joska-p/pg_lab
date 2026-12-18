/**
 * Unified input manager for a canvas.
 *
 * Instead of each behavior (pan, zoom, pointer, touch gestures…) adding its own DOM listeners to
 * the canvas, a single `InputManager` attaches the listeners and dispatches to named subscribers.
 * This avoids redundant listeners and prepares touch gestures (pinch-to-zoom, multi-finger drag)
 * without multiplying `addEventListener` calls.
 *
 * Input conflicts are avoided by construction: each behavior listens to a distinct input (button,
 * wheel, finger count…). Glaze never arbitrates between two subscribers on the same input; that is
 * the consumer's responsibility.
 */
import { ListenerRegistry } from '../listeners.ts';

export type WheelHandler = (event: WheelEvent) => void;
export type PointerHandler = (event: PointerEvent) => void;

export class InputManager {
    private readonly canvas: HTMLCanvasElement;

    private readonly wheelHandlers = new ListenerRegistry<WheelHandler>();
    private readonly pointerDownHandlers = new ListenerRegistry<PointerHandler>();
    private readonly pointerMoveHandlers = new ListenerRegistry<PointerHandler>();
    private readonly pointerUpHandlers = new ListenerRegistry<PointerHandler>();

    private readonly handleWheel = (event: WheelEvent): void => {
        this.wheelHandlers.notify(event);
    };

    private readonly handlePointerDown = (event: PointerEvent): void => {
        this.pointerDownHandlers.notify(event);
    };

    private readonly handlePointerMove = (event: PointerEvent): void => {
        this.pointerMoveHandlers.notify(event);
    };

    private readonly handlePointerUp = (event: PointerEvent): void => {
        this.pointerUpHandlers.notify(event);
    };

    constructor(canvas: HTMLCanvasElement) {
        this.canvas = canvas;
        this.attach();
    }

    private attach(): void {
        const canvas = this.canvas;

        canvas.addEventListener('wheel', this.handleWheel, { passive: false });
        canvas.addEventListener('pointerdown', this.handlePointerDown);
        canvas.addEventListener('pointermove', this.handlePointerMove);
        canvas.addEventListener('pointerup', this.handlePointerUp);
        canvas.addEventListener('pointercancel', this.handlePointerUp);
        canvas.addEventListener('pointerleave', this.handlePointerUp);
        canvas.addEventListener('lostpointercapture', this.handlePointerUp);
    }

    private detach(): void {
        const canvas = this.canvas;

        canvas.removeEventListener('wheel', this.handleWheel);
        canvas.removeEventListener('pointerdown', this.handlePointerDown);
        canvas.removeEventListener('pointermove', this.handlePointerMove);
        canvas.removeEventListener('pointerup', this.handlePointerUp);
        canvas.removeEventListener('pointercancel', this.handlePointerUp);
        canvas.removeEventListener('pointerleave', this.handlePointerUp);
        canvas.removeEventListener('lostpointercapture', this.handlePointerUp);
    }

    /** Subscribes to wheel events. Returns the unsubscription function. */
    subscribeWheel(handler: WheelHandler): () => void {
        return this.wheelHandlers.subscribe(handler);
    }

    /** Subscribes to `pointerdown` events. Returns the unsubscription function. */
    subscribePointerDown(handler: PointerHandler): () => void {
        return this.pointerDownHandlers.subscribe(handler);
    }

    /** Subscribes to `pointermove` events. Returns the unsubscription function. */
    subscribePointerMove(handler: PointerHandler): () => void {
        return this.pointerMoveHandlers.subscribe(handler);
    }

    /**
     * Subscribes to terminal events `pointerup` / `pointercancel` / `pointerleave` /
     * `lostpointercapture`. Returns the unsubscription function.
     */
    subscribePointerUp(handler: PointerHandler): () => void {
        return this.pointerUpHandlers.subscribe(handler);
    }

    /** Detaches every DOM listener and clears all subscriptions. */
    dispose(): void {
        this.detach();
        this.wheelHandlers.clear();
        this.pointerDownHandlers.clear();
        this.pointerMoveHandlers.clear();
        this.pointerUpHandlers.clear();
    }
}
