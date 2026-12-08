import { useMemo } from 'react';

import { EngineStore } from '../core/engine/EngineStore.ts';
import { Uniforms } from '../core/pipeline/Uniforms.ts';
import { Pointer } from '../core/pointer/Pointer.ts';
import { Clock } from '../core/time/Clock.ts';
import { View } from '../core/view/View.ts';
import { GlazeContext } from './hooks.ts';
import type { GlazeContextValue, GlazeControllers, GlazeProviderProps } from './types.ts';

/**
 * Creates shared controllers, preserves any overridden instances, respects disabled ones (`null`),
 * and exposes them to both UI controls and `<GlazeCanvas>`. Also creates the store where the canvas
 * publishes its engine. Only stable object references pass through context: no per-frame values
 * enter React state.
 */
export function GlazeProvider({ children, ...overrides }: GlazeProviderProps) {
    const controllers = useMemo<GlazeControllers>(
        () => ({
            view: overrides.view === undefined ? new View() : overrides.view,
            pointer: overrides.pointer === undefined ? new Pointer() : overrides.pointer,
            clock: overrides.clock === undefined ? new Clock() : overrides.clock,
            uniforms: overrides.uniforms ?? new Uniforms(),
        }),
        [overrides.view, overrides.pointer, overrides.clock, overrides.uniforms],
    );
    const engineStore = useMemo(() => new EngineStore(), []);
    const value = useMemo<GlazeContextValue>(
        () => ({ controllers, engineStore }),
        [controllers, engineStore],
    );

    return <GlazeContext.Provider value={value}>{children}</GlazeContext.Provider>;
}
