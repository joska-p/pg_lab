import type { Point2D } from '../view/types.ts';
import type { PointerChangeListener } from './types.ts';

const INITIAL_POSITION: Point2D = { x: 0, y: 0 };

function copyPoint(point: Point2D): Point2D {
    return { x: point.x, y: point.y };
}

/**
 * Contrôleur de pointeur créé hors du canvas et partagé avec la façade React. Stocke la position
 * courante et celle de la frame précédente dans le repère scène, ainsi que l'état du bouton gauche.
 * Ignore tout de WebGL et de React.
 */
export class Pointer {
    private currentPosition: Point2D = INITIAL_POSITION;
    private currentPreviousPosition: Point2D = INITIAL_POSITION;
    private currentPressed = false;
    private readonly listeners = new Set<PointerChangeListener>();

    get position(): Point2D {
        return this.currentPosition;
    }

    get previousPosition(): Point2D {
        return this.currentPreviousPosition;
    }

    get pressed(): boolean {
        return this.currentPressed;
    }

    move(position: Point2D): void {
        if (position.x === this.currentPosition.x && position.y === this.currentPosition.y) {
            return;
        }
        this.currentPosition = copyPoint(position);
        this.notifyListeners();
    }

    press(position: Point2D): void {
        // La position précédente s'aligne sur le point d'enfoncement : le trait ne part pas d'un
        // point antérieur au clic.
        this.currentPosition = copyPoint(position);
        this.currentPreviousPosition = copyPoint(position);
        this.currentPressed = true;
        this.notifyListeners();
    }

    release(): void {
        if (!this.currentPressed) {
            return;
        }
        this.currentPressed = false;
        this.notifyListeners();
    }

    /**
     * Clôt la frame : la position courante devient la position précédente de la frame suivante. Un
     * pinceau peut ainsi tracer le segment parcouru entre deux frames.
     */
    endFrame(): void {
        this.currentPreviousPosition = this.currentPosition;
    }

    readonly subscribe = (listener: PointerChangeListener): (() => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    private notifyListeners(): void {
        for (const listener of this.listeners) {
            listener();
        }
    }
}
