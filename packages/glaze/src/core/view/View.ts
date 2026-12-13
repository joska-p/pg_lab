import { ListenerRegistry } from '../listeners.ts';
import type { Point2D, ViewChangeListener, ViewOptions } from './types.ts';

const DEFAULT_CENTER: Point2D = { x: 0, y: 0 };
const DEFAULT_ZOOM = 1;

function assertFiniteNumber(value: number, name: string): void {
    if (!Number.isFinite(value)) {
        throw new RangeError(`${name} must be a finite number (received: ${value}).`);
    }
}

function assertStrictlyPositive(value: number, name: string): void {
    assertFiniteNumber(value, name);
    if (value <= 0) {
        throw new RangeError(`${name} must be strictly positive (received: ${value}).`);
    }
}

/**
 * Contrôleur de vue 2D (center + zoom) créé hors du canvas et partagé entre l'interface et le
 * runtime. Ignore tout de WebGL et de React.
 */
export class View {
    private readonly initialCenter: Point2D;
    private readonly initialZoom: number;
    private readonly listeners = new ListenerRegistry<ViewChangeListener>();
    private readonly maxZoom: number;
    private currentCenter: Point2D;
    private currentZoom: number;

    constructor(options: ViewOptions = {}) {
        const center = options.center ?? DEFAULT_CENTER;
        assertFiniteNumber(center.x, 'center x');
        assertFiniteNumber(center.y, 'center y');
        const zoom = options.zoom ?? DEFAULT_ZOOM;
        assertStrictlyPositive(zoom, 'zoom');
        // Absent maxZoom stays unbounded (Infinity); an explicit value must be finite.
        const maxZoom = options.maxZoom;
        if (maxZoom !== undefined) {
            assertStrictlyPositive(maxZoom, 'maxZoom');
        }

        this.initialCenter = { x: center.x, y: center.y };
        this.initialZoom = zoom;
        this.currentCenter = { x: center.x, y: center.y };
        this.currentZoom = zoom;
        this.maxZoom = maxZoom ?? Number.POSITIVE_INFINITY;
    }

    get center(): Point2D {
        return this.currentCenter;
    }

    get zoom(): number {
        return this.currentZoom;
    }

    setCenter(x: number, y: number): void {
        this.currentCenter = { x, y };
        this.notifyListeners();
    }

    /** Déplace le centre proportionnellement à 1 / zoom à partir d'un delta normalisé. */
    panBy(deltaNormalizedX: number, deltaNormalizedY: number): void {
        if (deltaNormalizedX === 0 && deltaNormalizedY === 0) {
            return;
        }
        this.currentCenter = {
            x: this.currentCenter.x + deltaNormalizedX / this.currentZoom,
            y: this.currentCenter.y + deltaNormalizedY / this.currentZoom,
        };
        this.notifyListeners();
    }

    /** Applique un zoom multiplicatif centré sur un point exprimé dans le repère scène. */
    zoomAt(factor: number, cursorScenePoint: Point2D): void {
        if (factor <= 0 || !Number.isFinite(factor) || factor === 1) {
            return;
        }
        const nextZoom = Math.min(this.currentZoom * factor, this.maxZoom);
        if (nextZoom === this.currentZoom) {
            return;
        }

        // Maintient le point du monde sous le curseur immobile après le changement d'échelle.
        const scaleOffset = 1 / this.currentZoom - 1 / nextZoom;
        this.currentCenter = {
            x: this.currentCenter.x + cursorScenePoint.x * scaleOffset,
            y: this.currentCenter.y + cursorScenePoint.y * scaleOffset,
        };
        this.currentZoom = nextZoom;
        this.notifyListeners();
    }

    reset(): void {
        this.currentCenter = { x: this.initialCenter.x, y: this.initialCenter.y };
        this.currentZoom = this.initialZoom;
        this.notifyListeners();
    }

    readonly subscribe = (listener: ViewChangeListener): (() => void) =>
        this.listeners.subscribe(listener);

    private notifyListeners(): void {
        this.listeners.notify();
    }
}
