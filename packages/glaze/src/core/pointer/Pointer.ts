import { ListenerRegistry } from '../listeners.ts';
import type { Point2D } from '../view/types.ts';
import type { PointerChangeListener } from './types.ts';

const INITIAL_POSITION: Point2D = { x: 0, y: 0 };

function copyPoint(point: Point2D): Point2D {
    return { x: point.x, y: point.y };
}

/**
 * External pointer controller. Current and previous-frame positions stay in client coordinates so
 * an Engine can reproject the complete history with its latest canvas geometry.
 */
export class Pointer {
    private currentPosition: Point2D = INITIAL_POSITION;
    private currentPreviousPosition: Point2D = INITIAL_POSITION;
    private currentPressed = false;
    private currentPresent = false;
    private readonly listeners = new ListenerRegistry<PointerChangeListener>();

    get position(): Point2D {
        return this.currentPosition;
    }

    get previousPosition(): Point2D {
        return this.currentPreviousPosition;
    }

    get pressed(): boolean {
        return this.currentPressed;
    }

    get present(): boolean {
        return this.currentPresent;
    }

    move(position: Point2D): void {
        const hasPositionChanged =
            position.x !== this.currentPosition.x || position.y !== this.currentPosition.y;

        if (!hasPositionChanged && this.currentPresent) {
            return;
        }

        this.currentPosition = copyPoint(position);
        this.currentPresent = true;
        this.notifyListeners();
    }

    press(position: Point2D): void {
        // The previous position aligns with the press point: the stroke does not start from a
        // point preceding the click.
        this.currentPosition = copyPoint(position);
        this.currentPreviousPosition = copyPoint(position);
        this.currentPressed = true;
        this.currentPresent = true;
        this.notifyListeners();
    }

    leave(): void {
        if (!this.currentPresent) {
            return;
        }

        this.currentPresent = false;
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
     * Closes the frame: the current position becomes the next frame's previous position. A brush
     * can thus draw the segment traversed between two frames.
     */
    endFrame(): void {
        this.currentPreviousPosition = this.currentPosition;
    }

    readonly subscribe = (listener: PointerChangeListener): (() => void) =>
        this.listeners.subscribe(listener);

    private notifyListeners(): void {
        this.listeners.notify();
    }
}
