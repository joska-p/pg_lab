import type { Uniforms } from './Uniforms.ts';

export type PassCadence = 'init' | 'tick' | 'frame';

export type ResourceWrap = 'repeat' | 'clamp';

/**
 * Sampling filter for a resource, applied to minification and magnification. `nearest` is the
 * default; mipmapping is out of scope. Per-format acceptance is defined on
 * {@linkcode ResourceFormat}.
 */
export type ResourceFilter = 'nearest' | 'linear';

/**
 * Resource texel formats and their policies:
 *
 * - `rgba8`: ping-pong render target; `nearest` or `linear`; canvas-matched eligible.
 * - `rgba16f`: float ping-pong render target preserving values outside `[0, 1]`; `nearest` or
 *   `linear`; canvas-matched eligible; requires `EXT_color_buffer_float` at runtime.
 * - `rgba32f`: float ping-pong render target preserving values outside `[0, 1]`; nearest-only (32-bit
 *   float filtering is not guaranteed); canvas-matched eligible; requires `EXT_color_buffer_float`
 *   at runtime.
 * - `rg32f`: CPU-uploaded data texture, sampler-readable only and never a pass target; nearest-only.
 */
/**
 * Pass-targetable resource formats, backed by a ping-pong framebuffer pair. These are also the
 * formats a canvas-matched resource accepts.
 */
export type RenderTargetFormat = 'rgba8' | 'rgba16f' | 'rgba32f';

export type ResourceFormat = RenderTargetFormat | 'rg32f';

interface ResourceDescriptionBase {
    readonly id: string;
    readonly wrap: ResourceWrap;
    readonly filter?: ResourceFilter;
}

/** Fixed-size resource. Per-format policies are defined on {@linkcode ResourceFormat}. */
export interface FixedResourceDescription extends ResourceDescriptionBase {
    readonly canvasMatched?: false;
    readonly width: number;
    readonly height: number;
    readonly format?: ResourceFormat;
}

/**
 * Resource whose size follows the canvas drawing buffer: sized from
 * `drawingBufferWidth`/`drawingBufferHeight` at construction and reallocated on
 * `PipelineRuntime.resizeCanvasMatchedResources` (called by `Engine.resize()`). Content is not
 * preserved across a resize. Accepts the render-target formats `rgba8` (the default), `rgba16f` and
 * `rgba32f`; the CPU-uploaded `rg32f` data format is rejected.
 */
export interface CanvasMatchedResourceDescription extends ResourceDescriptionBase {
    readonly canvasMatched: true;
    readonly width?: never;
    readonly height?: never;
    readonly format?: RenderTargetFormat;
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

/**
 * Straight-alpha compositing (`alpha`), addition (`additive`), or component-wise minimum (`min`)
 * into the target; absence replaces the target. Scatter-style passes use additive blending for
 * histograms and min blending for parallel reductions.
 */
export type PassBlend = 'alpha' | 'additive' | 'min';

/**
 * How a pass covers its target. `fullscreen` (the default) draws one oversized triangle over the
 * whole target. `points` draws one GL point per texel of `source`, which lets a vertex shader read
 * a source texel, choose a target position, and let additive blending accumulate into it.
 */
export interface PassPointsDraw {
    readonly mode: 'points';
    /** Resource whose texel count is the number of points to draw. */
    readonly source: string;
    /** Vertex shader that positions each source texel's point in the target. */
    readonly vertexShader: string;
}

/** Description déclarative d'une passe de rendu, sans état ni référence WebGL. */
export interface PassDescription {
    readonly id: string;
    readonly cadence: PassCadence;
    readonly fragmentShader: string;
    /** Point scattering; defaults to the runtime's fullscreen triangle when omitted. */
    readonly draw?: PassPointsDraw;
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
