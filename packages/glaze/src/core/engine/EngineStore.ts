import { ListenerRegistry } from '../listeners.ts';
import type { Engine } from './Engine.ts';

/**
 * Rendezvous between the canvas-owned Engine and controls waiting for availability. The store owns
 * the single-canvas claim and the identity-checked publication slot. `get` and `subscribe` have
 * stable identities for `useSyncExternalStore`.
 */
export class EngineStore {
    private engine: Engine | null = null;
    private claimOwner: symbol | null = null;
    private readonly listeners = new ListenerRegistry<() => void>();

    readonly get = (): Engine | null => this.engine;

    readonly subscribe = (listener: () => void): (() => void) => this.listeners.subscribe(listener);

    /**
     * Takes the single canvas slot and returns an identity token for {@linkcode release}. A second
     * canvas fails with the consumer-facing message at its mount effect.
     */
    claim(): symbol {
        if (this.claimOwner !== null) {
            throw new Error('A GlazeProvider supports at most one GlazeCanvas.');
        }

        const owner = Symbol('GlazeCanvas');

        this.claimOwner = owner;

        return owner;
    }

    /**
     * Releases the slot only while `owner` still holds it: a stale cleanup cannot clear a newer
     * claim.
     */
    release(owner: symbol): void {
        if (this.claimOwner === owner) {
            this.claimOwner = null;
        }
    }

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
