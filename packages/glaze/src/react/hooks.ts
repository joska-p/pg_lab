import { createContext, useContext, useSyncExternalStore } from 'react';

import type { Engine } from '../core/engine/Engine.ts';
import type { EngineStore } from '../core/engine/EngineStore.ts';
import type { Uniforms } from '../core/pipeline/Uniforms.ts';
import type { Pointer } from '../core/pointer/Pointer.ts';
import type { Clock } from '../core/time/Clock.ts';
import type { View } from '../core/view/View.ts';
import type { GlazeContextValue, GlazeControllers } from './types.ts';

/**
 * Provider context holding shared controllers and the canvas engine store. `null` means no
 * `<GlazeProvider>` is present in the tree; hooks reject calls outside of it.
 */
export const GlazeContext = createContext<GlazeContextValue | null>(null);

function useGlazeContext(): GlazeContextValue {
    const context = useContext(GlazeContext);

    if (context === null) {
        throw new Error('Glaze hooks must be called inside a <GlazeProvider>.');
    }

    return context;
}

/**
 * Shared controllers from the nearest provider: UI and canvas talk to the same instances.
 *
 * @public
 */
export function useGlazeControllers(): GlazeControllers {
    return useGlazeContext().controllers;
}

/** A disabled controller (`null`) is a usage error: fail loudly instead of silently returning null. */
function requireController<T>(value: T | null, hookName: string): T {
    if (value === null) {
        throw new Error(
            `${hookName}: controller is disabled in this <GlazeProvider> (prop set to null).`,
        );
    }

    return value;
}

/** @public */
export function useView(): View {
    return requireController(useGlazeControllers().view, 'useView');
}

/** @public */
export function usePointer(): Pointer {
    return requireController(useGlazeControllers().pointer, 'usePointer');
}

/** @public */
export function useClock(): Clock {
    return requireController(useGlazeControllers().clock, 'useClock');
}

/** @public */
export function useUniforms(): Uniforms {
    return useGlazeControllers().uniforms;
}

/**
 * Observe a numeric uniform without duplicating its mutable value in React state.
 *
 * @public
 */
export function useNumberUniform(name: string): number {
    const uniforms = useUniforms();
    const getSnapshot = () => uniforms.get(name);
    const value = useSyncExternalStore(uniforms.onChange, getSnapshot, getSnapshot);

    if (typeof value !== 'number') {
        throw new Error(`useNumberUniform: uniform "${name}" must contain a number.`);
    }

    return value;
}

/**
 * Store for the canvas engine. Reserved for internal adapters: consumers should use `useEngine`,
 * which subscribes to engine availability.
 *
 * @public
 */
export function useEngineStore(): EngineStore {
    return useGlazeContext().engineStore;
}

/**
 * Engine of the nearest `<GlazeCanvas>`, or `null` before it mounts. Re-renders when the engine
 * appears or disappears so callers do not need to guess mount order.
 *
 * @public
 */
export function useEngine(): Engine | null {
    const store = useEngineStore();

    return useSyncExternalStore(store.subscribe, store.get, store.get);
}
