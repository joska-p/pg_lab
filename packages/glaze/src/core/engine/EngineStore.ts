import { ListenerRegistry } from '../listeners.ts';
import type { Engine } from './Engine.ts';

/**
 * Point de rendez-vous entre le canvas, qui possède le moteur, et les contrôles, qui doivent
 * attendre qu'il existe. Le canvas publie son moteur au montage et le retire au démontage ; les
 * abonnés sont notifiés. `get` et `subscribe` ont une identité stable pour `useSyncExternalStore`.
 */
export class EngineStore {
    private engine: Engine | null = null;
    private readonly listeners = new ListenerRegistry<() => void>();

    readonly get = (): Engine | null => this.engine;

    readonly subscribe = (listener: () => void): (() => void) => this.listeners.subscribe(listener);

    publish(engine: Engine): void {
        if (this.engine === engine) {
            return;
        }
        this.engine = engine;
        this.notifyListeners();
    }

    clear(): void {
        if (this.engine === null) {
            return;
        }
        this.engine = null;
        this.notifyListeners();
    }

    private notifyListeners(): void {
        this.listeners.notify();
    }
}
