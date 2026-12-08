import type { Uniforms } from './Uniforms.ts';

export type PassCadence = 'init' | 'tick' | 'frame';

export type ResourceWrap = 'repeat' | 'clamp';

/** Description déclarative d'une ressource GPU, sans état ni référence WebGL. */
export interface ResourceDescription {
    readonly id: string;
    readonly width: number;
    readonly height: number;
    readonly wrap: ResourceWrap;
}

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

export type UniformValue =
    | number
    | readonly [number, number]
    | readonly [number, number, number]
    | readonly [number, number, number, number];

export type UniformChangeListener = () => void;

export interface PipelineRuntimeOptions {
    gl: WebGL2RenderingContext;
    description: PipelineDescription;
    uniforms?: Uniforms;
    onInvalidate?: () => void;
}

export type ResourceFormat = 'rgba8' | 'rg32f';

export interface ResourceDescription {
    readonly id: string;
    readonly width: number;
    readonly height: number;
    readonly wrap: ResourceWrap;
    /**
     * 'rg32f' : texture de données écrite depuis le CPU (PipelineRuntime.uploadResource), jamais
     * ciblée par une passe. Défaut : 'rgba8'.
     */
    readonly format?: ResourceFormat;
}
