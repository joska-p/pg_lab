import { useState } from 'react';

import { EngineStore } from '../core/engine/EngineStore.ts';
import { Uniforms } from '../core/pipeline/Uniforms.ts';
import { Pointer } from '../core/pointer/Pointer.ts';
import { Clock } from '../core/time/Clock.ts';
import { View } from '../core/view/View.ts';
import { GlazeContext } from './hooks.ts';
import type { GlazeContextValue, GlazeControllers, GlazeProviderProps } from './types.ts';

/** Provider-lifetime controller defaults, each constructed only when its slot first needs it. */
class DefaultControllers {
    private viewInstance?: View;
    private pointerInstance?: Pointer;
    private clockInstance?: Clock;
    private uniformsInstance?: Uniforms;

    get view(): View {
        return (this.viewInstance ??= new View());
    }

    get pointer(): Pointer {
        return (this.pointerInstance ??= new Pointer());
    }

    get clock(): Clock {
        return (this.clockInstance ??= new Clock());
    }

    get uniforms(): Uniforms {
        return (this.uniformsInstance ??= new Uniforms());
    }
}

/**
 * Creates shared controllers, preserves any overridden instances, respects disabled ones (`null`),
 * and exposes them to both UI controls and `<GlazeCanvas>`. Also creates the store where the canvas
 * publishes its engine. Only stable object references pass through context: no per-frame values
 * enter React state.
 */
export function GlazeProvider({ children, ...overrides }: GlazeProviderProps) {
    const [defaults] = useState(() => new DefaultControllers());
    const [engineStore] = useState(() => new EngineStore());
    const controllers: GlazeControllers = {
        view: overrides.view === undefined ? defaults.view : overrides.view,
        pointer: overrides.pointer === undefined ? defaults.pointer : overrides.pointer,
        clock: overrides.clock === undefined ? defaults.clock : overrides.clock,
        uniforms: overrides.uniforms === undefined ? defaults.uniforms : overrides.uniforms,
    };
    const value: GlazeContextValue = { controllers, engineStore };

    return <GlazeContext.Provider value={value}>{children}</GlazeContext.Provider>;
}
