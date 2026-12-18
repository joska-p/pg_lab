import { describe, expect, it, vi } from 'vite-plus/test';

import type { Engine } from './Engine.ts';
import { EngineStore } from './EngineStore.ts';

describe('EngineStore', () => {
    it('publishes and unpublishes the current engine with stable store methods', () => {
        const store = new EngineStore();
        // Boundary double: EngineStore only stores this reference and never calls Engine methods.
        const engine = {} as Engine;

        expect(store.get).toBe(store.get);
        expect(store.subscribe).toBe(store.subscribe);
        expect(store.get()).toBeNull();

        store.publish(engine);
        expect(store.get()).toBe(engine);
        store.unpublish(engine);
        expect(store.get()).toBeNull();
    });

    it('rejects a different engine while one is already published', () => {
        const store = new EngineStore();
        // Boundary doubles: identity is the only Engine behavior used by EngineStore.
        const currentEngine = {} as Engine;
        const secondEngine = {} as Engine;

        store.publish(currentEngine);

        expect(() => store.publish(secondEngine)).toThrow(/already published/u);
        expect(store.get()).toBe(currentEngine);
        expect(() => store.publish(currentEngine)).not.toThrow();
    });

    it('unpublishes only the expected engine', () => {
        const store = new EngineStore();
        // Boundary doubles: identity is the only Engine behavior used by EngineStore.
        const staleEngine = {} as Engine;
        const currentEngine = {} as Engine;

        store.publish(currentEngine);

        store.unpublish(staleEngine);
        expect(store.get()).toBe(currentEngine);

        store.unpublish(currentEngine);
        expect(store.get()).toBeNull();
        expect(() => store.unpublish(currentEngine)).not.toThrow();
    });

    it('notifies only for effective transitions and stops after unsubscribe', () => {
        const store = new EngineStore();
        // Boundary doubles: identity is the only Engine behavior used by EngineStore.
        const firstEngine = {} as Engine;
        const secondEngine = {} as Engine;
        const listener = vi.fn<() => void>();
        const unsubscribe = store.subscribe(listener);

        store.unpublish(firstEngine);
        store.publish(firstEngine);
        store.publish(firstEngine);
        expect(() => store.publish(secondEngine)).toThrow(/already published/u);
        store.unpublish(firstEngine);
        store.unpublish(firstEngine);
        expect(listener).toHaveBeenCalledTimes(2);

        unsubscribe();
        store.publish(firstEngine);
        expect(listener).toHaveBeenCalledTimes(2);
    });
});

describe('EngineStore canvas claim', () => {
    it('grants one canvas owner at a time and frees the slot on release', () => {
        const store = new EngineStore();

        const owner = store.claim();

        expect(() => store.claim()).toThrow('A GlazeProvider supports at most one GlazeCanvas.');

        store.release(owner);
        expect(() => store.claim()).not.toThrow();
    });

    it('ignores a stale release after a newer claim owns the slot', () => {
        const store = new EngineStore();
        const firstOwner = store.claim();

        store.release(firstOwner);
        store.claim();

        store.release(firstOwner);
        expect(() => store.claim()).toThrow('A GlazeProvider supports at most one GlazeCanvas.');
    });

    it('keeps the claim independent from engine publication', () => {
        const store = new EngineStore();
        // Boundary double: claim/release only track the canvas owner.
        const engine = {} as Engine;
        const owner = store.claim();

        store.publish(engine);
        store.unpublish(engine);
        expect(() => store.claim()).toThrow(/at most one GlazeCanvas/u);

        store.release(owner);
        expect(() => store.claim()).not.toThrow();
    });
});

describe('EngineStore listener contract', () => {
    it('runs every listener despite failures and throws AggregateError after publishing', () => {
        const store = new EngineStore();
        const engine = {} as Engine;
        const calls: string[] = [];

        store.subscribe(() => {
            calls.push('a');
            throw new Error('a-boom');
        });
        store.subscribe(() => calls.push('b'));
        expect(() => store.publish(engine)).toThrow(AggregateError);
        expect(calls).toEqual(['a', 'b']);
        expect(store.get()).toBe(engine);
    });
});
