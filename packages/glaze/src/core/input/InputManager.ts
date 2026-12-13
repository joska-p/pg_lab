/**
 * Gestionnaire unifié des entrées sur un canvas.
 *
 * Au lieu que chaque comportement (pan, zoom, pointeur, geste tactile…) ajoute ses propres
 * écouteurs DOM sur le canvas, un seul `InputManager` attache les écouteurs et dispatch vers des
 * abonnés nommés. Cela évite les écouteurs redondants et prépare les gestes tactiles
 * (pinch-to-zoom, drag multi-doigt) sans multiplier les `addEventListener`.
 *
 * Les conflits d'entrée sont évités par construction : chaque comportement écoute une entrée
 * distincte (bouton, molette, nombre de doigts…). Glaze n'arbitre jamais entre deux abonnés sur la
 * même entrée ; c'est la responsabilité du consumer.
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

    /** S'abonne aux événements de molette. Retourne le désabonnement. */
    subscribeWheel(handler: WheelHandler): () => void {
        return this.wheelHandlers.subscribe(handler);
    }

    /** S'abonne aux événements `pointerdown`. Retourne le désabonnement. */
    subscribePointerDown(handler: PointerHandler): () => void {
        return this.pointerDownHandlers.subscribe(handler);
    }

    /** S'abonne aux événements `pointermove`. Retourne le désabonnement. */
    subscribePointerMove(handler: PointerHandler): () => void {
        return this.pointerMoveHandlers.subscribe(handler);
    }

    /**
     * S'abonne aux événements terminaux `pointerup` / `pointercancel` / `pointerleave` /
     * `lostpointercapture`. Retourne le désabonnement.
     */
    subscribePointerUp(handler: PointerHandler): () => void {
        return this.pointerUpHandlers.subscribe(handler);
    }

    /** Détache tous les écouteurs DOM et vide les abonnements. */
    dispose(): void {
        this.detach();
        this.wheelHandlers.clear();
        this.pointerDownHandlers.clear();
        this.pointerMoveHandlers.clear();
        this.pointerUpHandlers.clear();
    }
}
