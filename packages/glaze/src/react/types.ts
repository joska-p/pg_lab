import type { CSSProperties, ReactNode } from 'react';

import type { EngineStore } from '../core/engine/EngineStore.ts';
import type { FrameContext } from '../core/engine/types.ts';
import type { GlazeFault } from '../core/errors.ts';
import type { PipelineDescription } from '../core/pipeline/types.ts';
import type { Uniforms, UniformValue } from '../core/pipeline/Uniforms.ts';
import type { Pointer } from '../core/pointer/Pointer.ts';
import type { Clock } from '../core/time/Clock.ts';
import type { View } from '../core/view/View.ts';

/**
 * Controllers shared between the consumer UI and the canvas. `null` means the controller is
 * disabled: the view no longer feeds the `uView*` uniforms, the pointer no longer wires events, and
 * the clock freezes time. Uniforms always have an instance.
 */
export interface GlazeControllers {
    readonly view: View | null;
    readonly pointer: Pointer | null;
    readonly clock: Clock | null;
    readonly uniforms: Uniforms;
}

/**
 * Single context value: the shared controllers and the store where the canvas publishes its Engine.
 * The two fields stay distinct even though they travel together.
 */
export interface GlazeContextValue {
    readonly controllers: GlazeControllers;
    readonly engineStore: EngineStore;
}

/**
 * Single configuration point for controllers: `undefined` falls back to the default, an instance
 * overrides it, and `null` disables it — for both the canvas and the hooks. Disabling the pointer
 * avoids invalidating renders when the experiment does not use it; disabling the clock freezes
 * time.
 */
export interface GlazeProviderProps {
    readonly view?: View | null;
    readonly pointer?: Pointer | null;
    readonly clock?: Clock | null;
    readonly uniforms?: Uniforms;
    readonly children?: ReactNode;
}

export interface GlazeCanvasProps {
    /**
     * Declarative pipeline rendered by the canvas. It must be referentially stable (a module-level
     * constant or memoized value): a new object identity across renders recreates the Engine and
     * therefore resets its GPU runtime and subscriptions. A DEV warning fires on unstable identity
     * (inline literal footgun).
     */
    readonly pipeline: PipelineDescription;
    /**
     * Computes experiment-specific frame uniforms from the current context. Called once per
     * rendered frame, before the render. Reserved Engine/Pipeline built-ins (`uResolution`,
     * `uTargetResolution`, time/frame, View, and Pointer) cannot be overridden; attempts fail the
     * frame preflight before any draw.
     */
    readonly frameUniforms?: (context: FrameContext) => Record<string, UniformValue>;
    /**
     * Receives every contained canvas-owned fault exactly once, annotated with its lifecycle phase
     * (#23, C12). A throwing handler propagates its own error without recursive invocation; cleanup
     * faults never throw at unmount (C13). Without a handler, faults are parked and rethrown during
     * the next render so the nearest error boundary catches them. In DEV the facade also logs the
     * fault chain alongside this channel (C14). Errors from non-canvas subscriptions (input,
     * uniforms, pointer, view, clock) are consumer subscription bugs outside the fault contract;
     * only frame listeners owned by the canvas join a fault episode (C15).
     */
    readonly onError?: (fault: GlazeFault) => void;
    /**
     * Notified once when the WebGL context is lost and frame production pauses. Loss is an event,
     * not a fault: the Engine stays published, so `useEngine()` keeps returning the same instance
     * throughout the episode.
     */
    readonly onContextLost?: () => void;
    /**
     * Notified after a successful restoration: an in-place rebuild of the same Engine, or the
     * deferred mount of a new Engine when the `pipeline` changed while the context was lost.
     */
    readonly onContextRestored?: () => void;
    readonly className?: string;
    /**
     * Canvas CSS. A supplied object replaces the default `{ display: 'block', width: '100%',
     * height: '100%' }` entirely instead of being merged, so callers can remove any default.
     */
    readonly style?: CSSProperties;
}
