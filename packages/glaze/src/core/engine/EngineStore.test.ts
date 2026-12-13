import { describe, expect, it, vi } from 'vite-plus/test';

import type { Engine } from './Engine.ts';
import { EngineStore } from './EngineStore.ts';

describe('EngineStore', () => {
    it('publishes and clears the current engine with stable store methods', () => {
        const store = new EngineStore();
        // Boundary double: EngineStore only stores this reference and never calls Engine methods.
        const engine = {} as Engine;

        expect(store.get).toBe(store.get);
        expect(store.subscribe).toBe(store.subscribe);
        expect(store.get()).toBeNull();

        store.publish(engine);
        expect(store.get()).toBe(engine);
        store.clear();
        expect(store.get()).toBeNull();
    });

    it('notifies only for effective transitions and stops after unsubscribe', () => {
        const store = new EngineStore();
        // Boundary doubles: identity is the only Engine behavior used by EngineStore.
        const firstEngine = {} as Engine;
        const secondEngine = {} as Engine;
        const listener = vi.fn<() => void>();
        const unsubscribe = store.subscribe(listener);

        store.clear();
        store.publish(firstEngine);
        store.publish(firstEngine);
        store.publish(secondEngine);
        store.clear();
        store.clear();
        expect(listener).toHaveBeenCalledTimes(3);

        unsubscribe();
        store.publish(firstEngine);
        expect(listener).toHaveBeenCalledTimes(3);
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
