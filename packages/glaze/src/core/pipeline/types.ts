import type { Uniforms } from './Uniforms.ts';

export type PassCadence = 'init' | 'tick' | 'frame';

export type ResourceWrap = 'repeat' | 'clamp';

/**
 * Sampling filter for a resource, applied to minification and magnification. `nearest` is the
 * default; mipmapping is out of scope. RG32F data resources and RGBA32F render targets stay
 * nearest-only and reject `linear`; RGBA8 and RGBA16F accept both filters.
 */
export type ResourceFilter = 'nearest' | 'linear';

/**
 * Resource texel formats and their policies:
 *
 * - `rgba8`: ping-pong render target (also the only canvas-matched format); `nearest` or `linear`.
 * - `rgba16f`: float ping-pong render target preserving values outside `[0, 1]`; `nearest` or
 *   `linear`; requires `EXT_color_buffer_float` at runtime.
 * - `rgba32f`: float ping-pong render target preserving values outside `[0, 1]`; nearest-only (32-bit
 *   float filtering is not guaranteed); requires `EXT_color_buffer_float` at runtime.
 * - `rg32f`: CPU-uploaded data texture, sampler-readable only and never a pass target; nearest-only.
 */
export type ResourceFormat = 'rgba8' | 'rgba16f' | 'rgba32f' | 'rg32f';

interface ResourceDescriptionBase {
    readonly id: string;
    readonly wrap: ResourceWrap;
    readonly filter?: ResourceFilter;
}

/**
 * Fixed-size resource. `rg32f` is CPU-uploaded, sampler-readable only, never a pass target.
 * `rgba16f` and `rgba32f` are float render targets that preserve values outside `[0, 1]` and
 * require the `EXT_color_buffer_float` extension at runtime; `rgba16f` accepts `linear` while
 * `rgba32f` stays nearest-only.
 */
export interface FixedResourceDescription extends ResourceDescriptionBase {
    readonly canvasMatched?: false;
    readonly width: number;
    readonly height: number;
    readonly format?: ResourceFormat;
}

/**
 * Resource whose size follows the canvas drawing buffer: sized from
 * `drawingBufferWidth`/`drawingBufferHeight` at construction and reallocated on
 * `PipelineRuntime.resizeCanvasMatchedResources` (called by `Engine.resize()`). RGBA8 only; content
 * is not preserved across a resize.
 */
export interface CanvasMatchedResourceDescription extends ResourceDescriptionBase {
    readonly canvasMatched: true;
    readonly width?: never;
    readonly height?: never;
    readonly format?: 'rgba8';
}

/** Declarative GPU resource description, without state or WebGL reference. */
export type ResourceDescription = FixedResourceDescription | CanvasMatchedResourceDescription;

/** Liaison d'une passe vers une ressource lue dans un uniform de type sampler. */
export interface PassRead {
    readonly uniform: string;
    readonly resource: string;
}

/** Destination d'une passe : l'écran ou une ressource. */
export type PassTarget = 'screen' | { readonly resource: string };

/** Straight-alpha compositing over the target; absence replaces the target. */
export type PassBlend = 'alpha';

/** Description déclarative d'une passe de rendu, sans état ni référence WebGL. */
export interface PassDescription {
    readonly id: string;
    readonly cadence: PassCadence;
    readonly fragmentShader: string;
    readonly reads?: readonly PassRead[];
    readonly target: PassTarget;
    /** Optional blend mode applied when drawing this pass. */
    readonly blend?: PassBlend;
}

/** Graphe de passes décrit comme donnée pure. */
export interface PipelineDescription {
    readonly resources?: readonly ResourceDescription[];
    readonly passes: readonly PassDescription[];
}

export interface PipelineRuntimeOptions {
    gl: WebGL2RenderingContext;
    description: PipelineDescription;
    uniforms?: Uniforms;
    onInvalidate?: () => void;
}
