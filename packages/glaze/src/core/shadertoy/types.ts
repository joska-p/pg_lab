import type { FrameContext } from '../engine/types.ts';
import type { PipelineDescription } from '../pipeline/types.ts';
import type { UniformValue } from '../pipeline/Uniforms.ts';

/**
 * Passe de post-traitement appliquée après le shader source. Chaque effet lit le résultat précédent
 * via l'uniform `u_source` depuis la ressource `main`.
 */
export interface ShadertoyEffect {
    readonly id: string;
    readonly fragmentShader: string;
}

export interface ShadertoyAdapterOptions {
    readonly fragmentShader: string;
    /**
     * Largeur du canvas / ressource intermédiaire, en pixels. Requis quand des effets sont
     * présents.
     */
    readonly width?: number;
    /**
     * Hauteur du canvas / ressource intermédiaire, en pixels. Requis quand des effets sont
     * présents.
     */
    readonly height?: number;
    readonly passId?: string;
    /** Passes de post-traitement appliquées après le shader source (grain, smin, smax…). */
    readonly effects?: ReadonlyArray<ShadertoyEffect>;
}

export interface ShadertoyAdapter {
    readonly description: PipelineDescription;
    frameUniforms: (context: FrameContext) => Record<string, UniformValue>;
    reset: () => void;
}
