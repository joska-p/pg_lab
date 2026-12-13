import { ListenerRegistry } from '../listeners.ts';
import type { Engine } from './Engine.ts';

/**
 * Rendezvous between the canvas-owned Engine and controls waiting for availability. Publication is
 * identity-checked so stale cleanup cannot remove a newer Engine. `get` and `subscribe` have stable
 * identities for `useSyncExternalStore`.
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
        if (this.engine !== null) {
            throw new Error('An Engine is already published in this store.');
        }
        this.engine = engine;
        this.notifyListeners();
    }

    unpublish(expectedEngine: Engine): void {
        if (this.engine !== expectedEngine) {
            return;
        }
        this.engine = null;
        this.notifyListeners();
    }

    private notifyListeners(): void {
        this.listeners.notify();
    }
}
