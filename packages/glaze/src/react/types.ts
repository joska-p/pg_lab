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
 * Contrôleurs partagés entre l'interface du consumer et le canvas. `null` signifie que le
 * contrôleur est désactivé : la view n'alimente plus les uniforms `uView*`, le pointeur ne branche
 * plus d'événements, la clock fige le temps. Les uniforms ont toujours un objet.
 */
export interface GlazeControllers {
    readonly view: View | null;
    readonly pointer: Pointer | null;
    readonly clock: Clock | null;
    readonly uniforms: Uniforms;
}

/**
 * Valeur unique du contexte : les contrôleurs partagés et le store où le canvas publie son moteur.
 * Les deux champs restent distincts même s'ils transitent ensemble.
 */
export interface GlazeContextValue {
    readonly controllers: GlazeControllers;
    readonly engineStore: EngineStore;
}

/**
 * Seul point de configuration des contrôleurs : `undefined` retombe sur le défaut, une instance
 * s'impose, `null` désactive — pour le canvas comme pour les hooks. La désactivation du pointeur
 * évite d'invalider le rendu quand l'expérience ne l'utilise pas ; celle de la clock fige le
 * temps.
 */
export interface GlazeProviderProps {
    readonly view?: View | null;
    readonly pointer?: Pointer | null;
    readonly clock?: Clock | null;
    readonly uniforms?: Uniforms;
    readonly children?: ReactNode;
}

export interface GlazeCanvasProps {
    readonly pipeline: PipelineDescription;
    /**
     * Computes experiment-specific frame uniforms from the current context. Called once per
     * rendered frame, before the render. Reserved Engine/Pipeline built-ins (`uResolution`,
     * `uTargetResolution`, time/frame, View, and Pointer) cannot be overridden; attempts fail the
     * frame preflight before any draw.
     */
    readonly frameUniforms?: (context: FrameContext) => Record<string, UniformValue>;
    /**
     * Receives every contained canvas-owned fault, annotated with its lifecycle phase (#23). A
     * throwing handler propagates its own error without recursive invocation. Without a handler,
     * asynchronous faults rethrow during React rendering so the nearest error boundary catches
     * them.
     */
    readonly onError?: (fault: GlazeFault) => void;
    readonly className?: string;
    /**
     * Canvas CSS. A supplied object replaces the default `{ display: 'block', width: '100%',
     * height: '100%' }` entirely instead of being merged, so callers can remove any default.
     */
    readonly style?: CSSProperties;
}
