import { describe, expect, it, vi } from 'vite-plus/test';

import { createMockWebGl2 } from '../../tests/webgl2Mock.ts';
import { PipelineRuntime } from './PipelineRuntime.ts';
import type { PipelineDescription } from './types.ts';
import { Uniforms } from './Uniforms.ts';

function createRuntime(description: PipelineDescription, maxTextureUnits?: number) {
    const mock = createMockWebGl2({ maxTextureUnits });
    const runtime = new PipelineRuntime({ gl: mock.gl, description });
    return { ...mock, runtime };
}

describe('PipelineRuntime description validation', () => {
    const invalidCases: Array<{
        name: string;
        description: PipelineDescription;
        error: RegExp;
    }> = [
        {
            name: 'empty resource id',
            description: {
                resources: [{ id: '', width: 1, height: 1, wrap: 'clamp' }],
                passes: [],
            },
            error: /non-empty id/,
        },
        {
            name: 'non-integer resource dimensions',
            description: {
                resources: [{ id: 'state', width: 1.5, height: 1, wrap: 'clamp' }],
                passes: [],
            },
            error: /positive integer width and height/,
        },
        {
            name: 'duplicate resource id',
            description: {
                resources: [
                    { id: 'state', width: 1, height: 1, wrap: 'clamp' },
                    { id: 'state', width: 1, height: 1, wrap: 'repeat' },
                ],
                passes: [],
            },
            error: /declared multiple times/,
        },
        {
            name: 'empty pass id',
            description: {
                passes: [{ id: '', cadence: 'frame', fragmentShader: '', target: 'screen' }],
            },
            error: /non-empty id/,
        },
        {
            name: 'duplicate pass id',
            description: {
                passes: [
                    { id: 'draw', cadence: 'frame', fragmentShader: '', target: 'screen' },
                    { id: 'draw', cadence: 'tick', fragmentShader: '', target: 'screen' },
                ],
            },
            error: /declared multiple times/,
        },
        {
            name: 'unknown target resource',
            description: {
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: '',
                        target: { resource: 'missing' },
                    },
                ],
            },
            error: /targets an unknown resource/,
        },
        {
            name: 'unknown read resource',
            description: {
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: '',
                        reads: [{ uniform: 'uState', resource: 'missing' }],
                        target: 'screen',
                    },
                ],
            },
            error: /reads an unknown resource/,
        },
        {
            name: 'duplicate sampler uniform',
            description: {
                resources: [{ id: 'state', width: 1, height: 1, wrap: 'clamp' }],
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: '',
                        reads: [
                            { uniform: 'uState', resource: 'state' },
                            { uniform: 'uState', resource: 'state' },
                        ],
                        target: 'screen',
                    },
                ],
            },
            error: /multiple reads for uniform/,
        },
    ];

    it.each(invalidCases)('rejects $name', ({ description, error }) => {
        const { gl } = createMockWebGl2();
        expect(() => new PipelineRuntime({ gl, description })).toThrow(error);
    });

    it('rejects passes that exceed the available texture units', () => {
        const description: PipelineDescription = {
            resources: [
                { id: 'a', width: 1, height: 1, wrap: 'clamp' },
                { id: 'b', width: 1, height: 1, wrap: 'clamp' },
            ],
            passes: [
                {
                    id: 'draw',
                    cadence: 'frame',
                    fragmentShader: '',
                    reads: [
                        { uniform: 'uA', resource: 'a' },
                        { uniform: 'uB', resource: 'b' },
                    ],
                    target: 'screen',
                },
            ],
        };

        expect(() => createRuntime(description, 1)).toThrow(/MAX_TEXTURE_IMAGE_UNITS/);
    });
});

describe('PipelineRuntime execution', () => {
    it('runs init once, frame passes in order, and tick passes once per tick', () => {
        const onInvalidate = vi.fn<() => void>();
        const mock = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            description: {
                passes: [
                    { id: 'a', cadence: 'frame', fragmentShader: 'frame-a', target: 'screen' },
                    { id: 'b', cadence: 'tick', fragmentShader: 'tick-b', target: 'screen' },
                    { id: 'c', cadence: 'init', fragmentShader: 'init-c', target: 'screen' },
                    { id: 'd', cadence: 'frame', fragmentShader: 'frame-d', target: 'screen' },
                ],
            },
            onInvalidate,
        });

        runtime.render(2);
        expect(mock.draws.map((draw) => draw.shader)).toEqual([
            'init-c',
            'frame-a',
            'tick-b',
            'tick-b',
            'frame-d',
        ]);

        mock.draws.length = 0;
        runtime.render(0);
        expect(mock.draws.map((draw) => draw.shader)).toEqual(['frame-a', 'frame-d']);

        mock.draws.length = 0;
        runtime.reset();
        expect(onInvalidate).toHaveBeenCalledTimes(1);
        runtime.render(0);
        expect(mock.draws.map((draw) => draw.shader)).toEqual(['init-c', 'frame-a', 'frame-d']);

        runtime.dispose();
    });

    it('alternates feedback reads and writes between the two resource textures', () => {
        const { runtime, draws } = createRuntime({
            resources: [{ id: 'state', width: 4, height: 4, wrap: 'repeat' }],
            passes: [
                {
                    id: 'step',
                    cadence: 'tick',
                    fragmentShader: 'uniform sampler2D uState;',
                    reads: [{ uniform: 'uState', resource: 'state' }],
                    target: { resource: 'state' },
                },
            ],
        });

        runtime.render(1);
        runtime.render(1);

        expect(draws).toHaveLength(2);
        const firstDraw = draws[0];
        const secondDraw = draws[1];
        const firstTarget = firstDraw?.targetTextureId;
        const firstRead = firstDraw?.textureUnitIds.get(0);
        expect(firstTarget).not.toBeNull();
        expect(firstRead).not.toBeUndefined();
        expect(firstTarget).not.toBe(firstRead);
        expect(secondDraw?.targetTextureId).toBe(firstRead);
        expect(secondDraw?.textureUnitIds.get(0)).toBe(firstTarget);

        runtime.dispose();
    });

    it('uploads scalar and vector uniforms with the GLSL numeric types', () => {
        const uniforms = new Uniforms({
            uFloat: 1.25,
            uVec: [1, 2],
            uCount: 3.9,
            uIndices: [1.2, 2.8, -1.9],
            uFlag: 1,
            uColor: [0.1, 0.2, 0.3, 0.4],
        });
        const mock = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            uniforms,
            description: {
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: `
                            uniform float uFloat;
                            uniform vec2 uVec;
                            uniform int uCount;
                            uniform ivec3 uIndices;
                            uniform bool uFlag;
                            uniform vec4 uColor;
                            uniform float uTime;
                        `,
                        target: 'screen',
                    },
                ],
            },
        });

        runtime.render(0, { uTime: 2.5 });

        expect(mock.uniformUploads).toEqual([
            { name: 'uFloat', values: [1.25] },
            { name: 'uVec', values: [1, 2] },
            { name: 'uCount', values: [3] },
            { name: 'uIndices', values: [1, 2, -1] },
            { name: 'uFlag', values: [1] },
            { name: 'uColor', values: [0.1, 0.2, 0.3, 0.4] },
            { name: 'uTime', values: [2.5] },
        ]);

        runtime.dispose();
    });

    it('rejects frame environment values duplicated in the uniforms store', () => {
        const uniforms = new Uniforms({ uTime: 1 });
        const mock = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            uniforms,
            description: {
                passes: [{ id: 'draw', cadence: 'frame', fragmentShader: '', target: 'screen' }],
            },
        });

        expect(() => runtime.render(0, { uTime: 2 })).toThrow(/both in the Uniforms store/);
        expect(mock.draws).toHaveLength(0);
        runtime.dispose();
    });

    it('requests invalidation for observable uniform changes only', () => {
        const onInvalidate = vi.fn<() => void>();
        const uniforms = new Uniforms();
        const { gl } = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl,
            uniforms,
            description: { passes: [] },
            onInvalidate,
        });

        uniforms.set('uValue', 1);
        uniforms.set('uValue', 2, { notify: false });
        expect(onInvalidate).toHaveBeenCalledTimes(1);

        runtime.dispose();
        uniforms.set('uValue', 3);
        expect(onInvalidate).toHaveBeenCalledTimes(1);
    });
});

describe('PipelineRuntime resources and lifecycle', () => {
    it('uploads correctly sized RG32F data and invalidates the pipeline', () => {
        const onInvalidate = vi.fn<() => void>();
        const mock = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            description: {
                resources: [
                    { id: 'samples', width: 2, height: 1, wrap: 'repeat', format: 'rg32f' },
                ],
                passes: [],
            },
            onInvalidate,
        });
        const data = new Float32Array([1, 2, 3, 4]);

        runtime.uploadResource('samples', data, 2, 1);

        expect(onInvalidate).toHaveBeenCalledTimes(1);
        expect(mock.textureUploads.at(-1)).toEqual({
            internalFormat: mock.gl.RG32F,
            width: 2,
            height: 1,
            format: mock.gl.RG,
            type: mock.gl.FLOAT,
            data,
        });
        expect(() => runtime.uploadResource('samples', new Float32Array(2), 2, 1)).toThrow(
            /Data length/,
        );

        runtime.dispose();
    });

    it('rejects uploads to non-data resources', () => {
        const { runtime } = createRuntime({
            resources: [{ id: 'state', width: 1, height: 1, wrap: 'clamp' }],
            passes: [],
        });

        expect(() => runtime.uploadResource('state', new Float32Array(2), 1, 1)).toThrow(
            /not a data resource/,
        );
        runtime.dispose();
    });

    it('releases every GPU resource exactly once and rejects rendering after disposal', () => {
        const { runtime, deletions } = createRuntime({
            resources: [{ id: 'state', width: 1, height: 1, wrap: 'clamp' }],
            passes: [{ id: 'draw', cadence: 'frame', fragmentShader: '', target: 'screen' }],
        });

        runtime.dispose();
        runtime.dispose();

        expect(runtime.isDisposed).toBe(true);
        expect(deletions.programs).toHaveLength(1);
        expect(deletions.textures).toHaveLength(2);
        expect(new Set(deletions.textures).size).toBe(2);
        expect(deletions.framebuffers).toHaveLength(2);
        expect(new Set(deletions.framebuffers).size).toBe(2);
        expect(deletions.vertexArrays).toHaveLength(1);
        expect(() => runtime.render(0)).toThrow(/has been disposed/);
    });

    it('cleans up allocated resources when shader compilation fails', () => {
        const mock = createMockWebGl2();

        expect(
            () =>
                new PipelineRuntime({
                    gl: mock.gl,
                    description: {
                        resources: [{ id: 'state', width: 1, height: 1, wrap: 'clamp' }],
                        passes: [
                            {
                                id: 'broken',
                                cadence: 'frame',
                                fragmentShader: 'compile-error',
                                target: 'screen',
                            },
                        ],
                    },
                }),
        ).toThrow(/Shader compilation failed \(broken\): mock shader compilation error/);

        expect(mock.deletions.textures).toHaveLength(2);
        expect(new Set(mock.deletions.textures).size).toBe(2);
        expect(mock.deletions.framebuffers).toHaveLength(2);
        expect(new Set(mock.deletions.framebuffers).size).toBe(2);
        expect(mock.deletions.vertexArrays).toHaveLength(1);
    });

    it('cleans up partially allocated resources when a framebuffer is incomplete', () => {
        const mock = createMockWebGl2({ framebufferStatus: 0 });

        expect(
            () =>
                new PipelineRuntime({
                    gl: mock.gl,
                    description: {
                        resources: [{ id: 'state', width: 1, height: 1, wrap: 'clamp' }],
                        passes: [],
                    },
                }),
        ).toThrow(/Incomplete framebuffer for resource "state"/);

        expect(mock.deletions.textures).toHaveLength(1);
        expect(mock.deletions.framebuffers).toHaveLength(1);
        expect(mock.deletions.vertexArrays).toHaveLength(1);
    });
});
