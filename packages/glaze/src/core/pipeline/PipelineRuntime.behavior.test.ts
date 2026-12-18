import { describe, expect, it, vi } from 'vite-plus/test';

import { createMockWebGl2 } from '../../tests/webgl2Mock.ts';
import { PipelineRuntime } from './PipelineRuntime.ts';
import type { PipelineDescription, ResourceDescription } from './types.ts';
import { Uniforms } from './Uniforms.ts';

function createRuntime(description: PipelineDescription, maxTextureUnits?: number) {
    const mock = createMockWebGl2({ maxTextureUnits });
    const runtime = new PipelineRuntime({ gl: mock.gl, description });

    return { ...mock, runtime };
}

function textureUploadTuples(
    mock: ReturnType<typeof createMockWebGl2>,
): [number, number, number, number, number][] {
    return mock.textureUploads.map(({ internalFormat, width, height, format, type }) => [
        internalFormat,
        width,
        height,
        format,
        type,
    ]);
}

function minFilterModes(mock: ReturnType<typeof createMockWebGl2>): unknown[] {
    return mock.calls
        .filter(
            (call) =>
                call.method === 'texParameteri' && call.args[1] === mock.gl.TEXTURE_MIN_FILTER,
        )
        .map((call) => call.args[2]);
}

function invalidPipelineDescription(description: unknown): PipelineDescription {
    // Boundary cast: malformed JavaScript inputs intentionally bypass TypeScript to test runtime
    // construction validation.
    return description as PipelineDescription;
}

describe('PipelineRuntime description validation', () => {
    const invalidCases: {
        name: string;
        description: PipelineDescription;
        error: RegExp;
    }[] = [
        {
            name: 'empty resource id',
            description: {
                resources: [{ id: '', width: 1, height: 1, wrap: 'clamp' }],
                passes: [],
            },
            error: /non-empty id/u,
        },
        {
            name: 'non-integer resource dimensions',
            description: {
                resources: [{ id: 'state', width: 1.5, height: 1, wrap: 'clamp' }],
                passes: [],
            },
            error: /positive integer width and height/u,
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
            error: /declared multiple times/u,
        },
        {
            name: 'empty pass id',
            description: {
                passes: [{ id: '', cadence: 'frame', fragmentShader: '', target: 'screen' }],
            },
            error: /non-empty id/u,
        },
        {
            name: 'duplicate pass id',
            description: {
                passes: [
                    { id: 'draw', cadence: 'frame', fragmentShader: '', target: 'screen' },
                    { id: 'draw', cadence: 'tick', fragmentShader: '', target: 'screen' },
                ],
            },
            error: /declared multiple times/u,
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
            error: /targets an unknown resource/u,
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
            error: /reads an unknown resource/u,
        },
        {
            name: 'pass targeting an RG32F resource without blending',
            description: {
                resources: [{ id: 'samples', width: 1, height: 1, wrap: 'clamp', format: 'rg32f' }],
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: '',
                        target: { resource: 'samples' },
                    },
                ],
            },
            error: /cannot target data resource/u,
        },
        {
            name: 'point draw from an unknown resource',
            description: {
                resources: [{ id: 'target', width: 2, height: 1, wrap: 'clamp' }],
                passes: [
                    {
                        id: 'scatter',
                        cadence: 'frame',
                        fragmentShader: '',
                        draw: {
                            mode: 'points',
                            source: 'missing',
                            vertexShader:
                                'void main() { gl_Position = vec4(0.0); gl_PointSize = 1.0; }',
                        },
                        target: { resource: 'target' },
                    },
                ],
            },
            error: /draws points from an unknown resource/u,
        },
        {
            name: 'RG32F resource with linear filtering',
            description: {
                resources: [
                    {
                        id: 'samples',
                        width: 1,
                        height: 1,
                        wrap: 'clamp',
                        format: 'rg32f',
                        filter: 'linear',
                    },
                ],
                passes: [],
            },
            error: /RG32F.*nearest|nearest.*RG32F/u,
        },
        {
            name: 'RGBA32F resource with linear filtering',
            description: {
                resources: [
                    {
                        id: 'state',
                        width: 1,
                        height: 1,
                        wrap: 'clamp',
                        format: 'rgba32f',
                        filter: 'linear',
                    },
                ],
                passes: [],
            },
            error: /RGBA32F.*nearest|nearest.*RGBA32F/u,
        },
        {
            name: 'canvas-matched RG32F resource',
            description: invalidPipelineDescription({
                resources: [{ id: 'samples', canvasMatched: true, wrap: 'clamp', format: 'rg32f' }],
                passes: [],
            }),
            error: /canvas-matched.*render-target format \(RGBA8, RGBA16F, RGBA32F\), not "RG32F"/u,
        },
        {
            name: 'canvas-matched RGBA32F resource with linear filtering',
            description: {
                resources: [
                    {
                        id: 'state',
                        canvasMatched: true,
                        wrap: 'clamp',
                        format: 'rgba32f',
                        filter: 'linear',
                    },
                ],
                passes: [],
            },
            error: /RGBA32F.*nearest|nearest.*RGBA32F/u,
        },
        {
            name: 'canvas-matched resource with explicit dimensions',
            description: {
                resources: [
                    // @ts-expect-error width/height are not part of the canvas-matched shape
                    { id: 'main', canvasMatched: true, width: 4, height: 4, wrap: 'clamp' },
                ],
                passes: [],
            },
            error: /canvas-matched/u,
        },
        {
            name: 'fixed resource without dimensions',
            description: invalidPipelineDescription({
                resources: [{ id: 'state', wrap: 'clamp' }],
                passes: [],
            }),
            error: /positive integer width and height/u,
        },
        {
            name: 'unknown resource format',
            description: invalidPipelineDescription({
                resources: [{ id: 'state', width: 1, height: 1, wrap: 'clamp', format: 'rgba64f' }],
                passes: [],
            }),
            error: /Resource "state" has an unknown format: "rgba64f"/u,
        },
        {
            name: 'unknown resource filter',
            description: invalidPipelineDescription({
                resources: [{ id: 'state', width: 1, height: 1, wrap: 'clamp', filter: 'cubic' }],
                passes: [],
            }),
            error: /unknown filter/u,
        },
        {
            name: 'unknown resource wrap',
            description: invalidPipelineDescription({
                resources: [{ id: 'state', width: 1, height: 1, wrap: 'mirror' }],
                passes: [],
            }),
            error: /unknown wrap/u,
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
            error: /multiple reads for uniform/u,
        },
        {
            name: 'read whose sampler uniform is inactive',
            description: {
                resources: [{ id: 'state', width: 1, height: 1, wrap: 'clamp' }],
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: '',
                        reads: [{ uniform: 'uState', resource: 'state' }],
                        target: 'screen',
                    },
                ],
            },
            error: /inactive|no active sampler2D|not an active/u,
        },
        {
            name: 'read bound to a non-sampler uniform',
            description: {
                resources: [{ id: 'state', width: 1, height: 1, wrap: 'clamp' }],
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: 'uniform float uState;',
                        reads: [{ uniform: 'uState', resource: 'state' }],
                        target: 'screen',
                    },
                ],
            },
            error: /sampler2D/u,
        },
        {
            name: 'active sampler missing from reads',
            description: {
                resources: [{ id: 'state', width: 1, height: 1, wrap: 'clamp' }],
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: 'uniform sampler2D uState;',
                        target: 'screen',
                    },
                ],
            },
            error: /reads/u,
        },
        {
            name: 'active matrix uniform',
            description: {
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: 'uniform mat3 uTransform;',
                        target: 'screen',
                    },
                ],
            },
            error: /unsupported active uniform "uTransform"/u,
        },
        {
            name: 'active uniform array',
            description: {
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: 'uniform float uWeights[3];',
                        target: 'screen',
                    },
                ],
            },
            error: /unsupported|array/u,
        },
        {
            name: 'active single-element uniform array',
            description: {
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: 'uniform float uWeights[1];',
                        target: 'screen',
                    },
                ],
            },
            error: /unsupported|array/u,
        },
        {
            name: 'active unsigned uniform',
            description: {
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: 'uniform uint uMask;',
                        target: 'screen',
                    },
                ],
            },
            error: /unsupported|unsigned/u,
        },
        {
            name: 'active unsupported sampler type',
            description: {
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: 'uniform samplerCube uEnv;',
                        target: 'screen',
                    },
                ],
            },
            error: /unsupported|sampler/u,
        },
    ];

    it.each(invalidCases)('rejects $name', ({ description, error }) => {
        const { gl } = createMockWebGl2();

        expect(() => new PipelineRuntime({ gl, description })).toThrow(error);
    });

    it('rejects reserved built-in names and sampler collisions in the initial store', () => {
        const cases = ['uResolution', 'uTargetResolution', 'uTime', 'uFrame'];

        for (const name of cases) {
            const { gl } = createMockWebGl2();

            expect(
                () =>
                    new PipelineRuntime({
                        gl,
                        description: {
                            passes: [
                                {
                                    id: 'draw',
                                    cadence: 'frame',
                                    fragmentShader: `uniform float ${name};`,
                                    target: 'screen',
                                },
                            ],
                        },
                        uniforms: new Uniforms({ [name]: 1 }),
                    }),
            ).toThrow(/reserved/u);
        }

        const { gl } = createMockWebGl2();

        expect(
            () =>
                new PipelineRuntime({
                    gl,
                    description: {
                        resources: [{ id: 'state', width: 1, height: 1, wrap: 'clamp' }],
                        passes: [
                            {
                                id: 'draw',
                                cadence: 'frame',
                                fragmentShader: 'uniform sampler2D uState;',
                                reads: [{ uniform: 'uState', resource: 'state' }],
                                target: 'screen',
                            },
                        ],
                    },
                    uniforms: new Uniforms({ uState: 0 }),
                }),
        ).toThrow(/sampler/u);
    });

    it('rejects initial store values with wrong arity or non-finite components', () => {
        const { gl } = createMockWebGl2();

        expect(
            () =>
                new PipelineRuntime({
                    gl,
                    description: {
                        passes: [
                            {
                                id: 'draw',
                                cadence: 'frame',
                                fragmentShader: 'uniform vec3 uColor;',
                                target: 'screen',
                            },
                        ],
                    },
                    uniforms: new Uniforms({ uColor: [1, 2] }),
                }),
        ).toThrow(/arity|width|components/u);

        const { gl: other } = createMockWebGl2();

        expect(
            () =>
                new PipelineRuntime({
                    gl: other,
                    description: {
                        passes: [
                            {
                                id: 'draw',
                                cadence: 'frame',
                                fragmentShader: 'uniform float uScale;',
                                target: 'screen',
                            },
                        ],
                    },
                    uniforms: new Uniforms({ uScale: Number.NaN }),
                }),
        ).toThrow(/finite/u);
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

        expect(() => createRuntime(description, 1)).toThrow(/MAX_TEXTURE_IMAGE_UNITS/u);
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
        expect(onInvalidate).toHaveBeenCalledOnce();
        runtime.render(0);
        expect(mock.draws.map((draw) => draw.shader)).toEqual(['init-c', 'frame-a', 'frame-d']);

        runtime.dispose();
    });

    it('draws one point per source texel with additive and minimum blending', () => {
        const { runtime, draws, calls, gl } = createRuntime({
            resources: [
                { id: 'field', width: 5, height: 3, wrap: 'clamp', format: 'rgba32f' },
                { id: 'histogram', width: 8, height: 1, wrap: 'clamp', format: 'rgba32f' },
                { id: 'range', width: 1, height: 1, wrap: 'clamp', format: 'rgba32f' },
            ],
            passes: [
                {
                    id: 'scatter',
                    cadence: 'frame',
                    fragmentShader: 'out vec4 fragColor; void main() { fragColor = vec4(1.0); }',
                    draw: {
                        mode: 'points',
                        source: 'field',
                        vertexShader: `
                            uniform sampler2D uField;
                            void main() {
                                gl_Position = vec4(0.0);
                                gl_PointSize = 1.0;
                            }
                        `,
                    },
                    reads: [{ uniform: 'uField', resource: 'field' }],
                    target: { resource: 'histogram' },
                    blend: 'additive',
                },
                {
                    id: 'reduce',
                    cadence: 'frame',
                    fragmentShader: 'out vec4 fragColor; void main() { fragColor = vec4(1.0); }',
                    draw: {
                        mode: 'points',
                        source: 'field',
                        vertexShader: `
                            uniform sampler2D uField;
                            void main() {
                                gl_Position = vec4(0.0);
                                gl_PointSize = 1.0;
                            }
                        `,
                    },
                    reads: [{ uniform: 'uField', resource: 'field' }],
                    target: { resource: 'range' },
                    blend: 'min',
                },
            ],
        });

        runtime.render(0);

        expect(draws).toHaveLength(2);

        for (const draw of draws) {
            expect(draw.mode).toBe(gl.POINTS);
            expect(draw.count).toBe(15);
        }

        const equationCalls = calls.filter((call) => call.method === 'blendEquation');

        expect(equationCalls.map((call) => call.args)).toEqual([[gl.FUNC_ADD], [gl.MIN]]);
        const blendCalls = calls.filter((call) => call.method === 'blendFuncSeparate');

        expect(blendCalls.map((call) => call.args)).toEqual([
            [1, 1, 1, 1],
            [1, 1, 1, 1],
        ]);
        runtime.dispose();
    });

    it('draws three fullscreen triangle vertices by default', () => {
        const { runtime, draws, gl } = createRuntime({
            passes: [{ id: 'draw', cadence: 'frame', fragmentShader: '', target: 'screen' }],
        });

        runtime.render(0);

        expect(draws).toHaveLength(1);
        expect(draws[0]?.mode).toBe(gl.TRIANGLES);
        expect(draws[0]?.count).toBe(3);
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
        expect(firstRead).toBeDefined();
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
        const uniforms = new Uniforms({ uCustom: 1 });
        const mock = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            uniforms,
            description: {
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: 'uniform float uCustom;',
                        target: 'screen',
                    },
                ],
            },
        });

        expect(() => runtime.render(0, { uCustom: 2 })).toThrow(/both in the Uniforms store/u);
        expect(mock.draws).toHaveLength(0);
        runtime.dispose();
    });

    it('preflights every pass before the first draw and rejects missing or invalid values', () => {
        const { gl, draws } = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl,
            description: {
                passes: [
                    { id: 'first', cadence: 'frame', fragmentShader: '', target: 'screen' },
                    {
                        id: 'second',
                        cadence: 'frame',
                        fragmentShader: 'uniform vec2 uMissing;',
                        target: 'screen',
                    },
                ],
            },
        });

        expect(() => runtime.render(0)).toThrow(/uMissing.*receives no value/u);
        expect(draws).toHaveLength(0);

        expect(() => runtime.render(0, { uMissing: 1 })).toThrow(/arity 2/u);
        expect(() => runtime.render(0, { uMissing: [1, Infinity] })).toThrow(/finite/u);
        expect(draws).toHaveLength(0);

        runtime.render(0, { uMissing: [1, 2] });
        expect(draws).toHaveLength(2);
        runtime.dispose();
    });

    it('rejects reserved frameUniforms overrides and sampler environment collisions', () => {
        const { gl, draws } = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl,
            description: {
                resources: [{ id: 'state', width: 1, height: 1, wrap: 'clamp' }],
                passes: [
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: 'uniform sampler2D uState; uniform float uTime;',
                        reads: [{ uniform: 'uState', resource: 'state' }],
                        target: 'screen',
                    },
                ],
            },
        });

        expect(() => runtime.render(0, { uTime: 3 }, ['uTime'])).toThrow(/reserved built-in/u);
        expect(() => runtime.render(0, { uTime: 3, uState: 0 })).toThrow(/pass sampler/u);
        expect(() => runtime.render(0, { uTime: 3, uTargetResolution: [1, 1] })).toThrow(
            /supplied per pass/u,
        );
        expect(draws).toHaveLength(0);
        runtime.dispose();
    });

    it('treats i-prefixed names as ordinary store and frame uniforms', () => {
        const mock = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            uniforms: new Uniforms({ iTime: 2.5 }),
            description: {
                passes: [
                    {
                        id: 'ordinary-names',
                        cadence: 'frame',
                        fragmentShader: 'uniform float iTime; uniform float iTimeDelta;',
                        target: 'screen',
                    },
                ],
            },
        });

        runtime.render(0, { iTimeDelta: 0.25 }, ['iTimeDelta']);
        expect(mock.uniformUploads).toEqual([
            { name: 'iTime', values: [2.5] },
            { name: 'iTimeDelta', values: [0.25] },
        ]);
        runtime.dispose();
    });

    it('enforces ordinary value and read rules for unsupported Shadertoy uniforms', () => {
        const { runtime, draws } = createRuntime({
            passes: [
                {
                    id: 'missing-value',
                    cadence: 'frame',
                    fragmentShader: 'uniform float iFrameRate;',
                    target: 'screen',
                },
            ],
        });

        expect(() => runtime.render(0)).toThrow(/iFrameRate.*receives no value/u);
        expect(draws).toHaveLength(0);
        runtime.dispose();

        expect(() =>
            createRuntime({
                passes: [
                    {
                        id: 'missing-read',
                        cadence: 'frame',
                        fragmentShader: 'uniform sampler2D iChannel0;',
                        target: 'screen',
                    },
                ],
            }),
        ).toThrow(/iChannel0.*must occur exactly once in reads/u);
    });

    it('supplies uTargetResolution independently for screen and resource passes', () => {
        const mock = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            description: {
                resources: [{ id: 'small', width: 4, height: 2, wrap: 'clamp' }],
                passes: [
                    {
                        id: 'offscreen',
                        cadence: 'frame',
                        fragmentShader: 'uniform vec2 uTargetResolution;',
                        target: { resource: 'small' },
                    },
                    {
                        id: 'screen',
                        cadence: 'frame',
                        fragmentShader: 'uniform vec2 uTargetResolution;',
                        target: 'screen',
                    },
                ],
            },
        });

        runtime.render(0);
        expect(mock.uniformUploads).toEqual([
            { name: 'uTargetResolution', values: [4, 2] },
            { name: 'uTargetResolution', values: [100, 100] },
        ]);
        runtime.dispose();
    });

    it('rejects invalid direct tick counts before drawing', () => {
        const { runtime, draws } = createRuntime({
            passes: [{ id: 'draw', cadence: 'tick', fragmentShader: '', target: 'screen' }],
        });

        for (const ticksDue of [-1, 0.5, Number.NaN, Infinity]) {
            expect(() => runtime.render(ticksDue)).toThrow(/finite nonnegative integer/u);
        }

        expect(draws).toHaveLength(0);
        runtime.dispose();
        expect(() => runtime.render(Number.NaN)).not.toThrow();
    });

    it('restores VAO, framebuffer and blend state when drawing fails', () => {
        const mock = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            description: {
                passes: [{ id: 'draw', cadence: 'frame', fragmentShader: '', target: 'screen' }],
            },
        });

        mock.faults.onNextCall('drawArrays', new Error('draw failed'));

        expect(() => runtime.render(0)).toThrow('draw failed');
        const methods = mock.calls.map((call) => call.method);
        const failedDraw = methods.lastIndexOf('drawArrays');

        expect(methods.slice(failedDraw + 1)).toEqual([
            'bindVertexArray',
            'bindFramebuffer',
            'disable',
        ]);
        expect(mock.calls.at(-3)?.args).toEqual([null]);
        expect(mock.calls.at(-2)?.args).toEqual([mock.gl.FRAMEBUFFER, null]);
        expect(mock.calls.at(-1)?.args).toEqual([mock.gl.BLEND]);
        runtime.dispose();
    });

    it('attempts every cleanup step and aggregates cleanup failures with the render failure', () => {
        const mock = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            description: {
                passes: [{ id: 'draw', cadence: 'frame', fragmentShader: '', target: 'screen' }],
            },
        });

        mock.faults.onEveryCall('bindVertexArray', new Error('VAO binding failed'));

        let thrown: unknown;

        try {
            runtime.render(0);
        } catch (error) {
            thrown = error;
        }

        if (!(thrown instanceof AggregateError)) {
            throw new Error('Expected an AggregateError from rendering and cleanup.');
        }

        expect(thrown.errors).toHaveLength(2);
        expect(mock.calls.map((call) => call.method).slice(-4)).toEqual([
            'bindVertexArray',
            'bindVertexArray',
            'bindFramebuffer',
            'disable',
        ]);
        expect(mock.draws).toHaveLength(0);
        mock.faults.clear();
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
        expect(onInvalidate).toHaveBeenCalledOnce();

        runtime.dispose();
        uniforms.set('uValue', 3);
        expect(onInvalidate).toHaveBeenCalledOnce();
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

        expect(onInvalidate).toHaveBeenCalledOnce();
        expect(mock.textureUploads.at(-1)).toEqual({
            internalFormat: mock.gl.RG32F,
            width: 2,
            height: 1,
            format: mock.gl.RG,
            type: mock.gl.FLOAT,
            data,
        });
        expect(() => runtime.uploadResource('samples', new Float32Array(2), 2, 1)).toThrow(
            /exactly width \* height \* 2/u,
        );

        runtime.dispose();
    });

    it('allocates RGBA8 and RG32F textures with their format GL enums', () => {
        const mock = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            description: {
                resources: [
                    { id: 'state', width: 1, height: 1, wrap: 'clamp' },
                    { id: 'samples', width: 1, height: 1, wrap: 'clamp', format: 'rg32f' },
                ],
                passes: [],
            },
        });

        expect(
            mock.textureUploads.map(({ internalFormat, format, type }) => [
                internalFormat,
                format,
                type,
            ]),
        ).toEqual([
            [mock.gl.RGBA8, mock.gl.RGBA, mock.gl.UNSIGNED_BYTE],
            [mock.gl.RGBA8, mock.gl.RGBA, mock.gl.UNSIGNED_BYTE],
            [mock.gl.RG32F, mock.gl.RG, mock.gl.FLOAT],
        ]);

        runtime.dispose();
    });

    it.each([
        {
            format: 'rgba16f',
            filter: 'linear',
            internalFormat: (gl: WebGL2RenderingContext) => gl.RGBA16F,
            expectedFilter: (gl: WebGL2RenderingContext) => gl.LINEAR,
        },
        {
            format: 'rgba16f',
            filter: undefined,
            internalFormat: (gl: WebGL2RenderingContext) => gl.RGBA16F,
            expectedFilter: (gl: WebGL2RenderingContext) => gl.NEAREST,
        },
        {
            format: 'rgba32f',
            filter: undefined,
            internalFormat: (gl: WebGL2RenderingContext) => gl.RGBA32F,
            expectedFilter: (gl: WebGL2RenderingContext) => gl.NEAREST,
        },
    ] as const)(
        'targets a $format resource with the expected filtering and reads it in a later pass',
        ({ format, filter, internalFormat, expectedFilter }) => {
            const mock = createMockWebGl2();
            const runtime = new PipelineRuntime({
                gl: mock.gl,
                description: {
                    resources: [
                        {
                            id: 'state',
                            width: 2,
                            height: 1,
                            wrap: 'clamp',
                            format,
                            ...(filter === undefined ? {} : { filter }),
                        },
                    ],
                    passes: [
                        {
                            id: 'write',
                            cadence: 'frame',
                            fragmentShader: 'write-state',
                            target: { resource: 'state' },
                        },
                        {
                            id: 'read',
                            cadence: 'frame',
                            fragmentShader: 'uniform sampler2D uState;',
                            reads: [{ uniform: 'uState', resource: 'state' }],
                            target: 'screen',
                        },
                    ],
                },
            });

            runtime.render(0);

            expect(
                mock.textureUploads.map(
                    ({ internalFormat: uploadInternalFormat, format: uploadFormat, type }) => [
                        uploadInternalFormat,
                        uploadFormat,
                        type,
                    ],
                ),
            ).toEqual([
                [internalFormat(mock.gl), mock.gl.RGBA, mock.gl.FLOAT],
                [internalFormat(mock.gl), mock.gl.RGBA, mock.gl.FLOAT],
            ]);
            expect(minFilterModes(mock)).toEqual([
                expectedFilter(mock.gl),
                expectedFilter(mock.gl),
            ]);
            expect(mock.draws).toHaveLength(2);
            const writeTarget = mock.draws[0]?.targetTextureId;

            expect(writeTarget).not.toBeNull();
            expect(mock.draws[1]?.textureUnitIds.get(0)).toBe(writeTarget);
            expect(mock.draws[1]?.targetTextureId).toBeNull();

            runtime.dispose();
        },
    );

    it.each([
        { format: 'rgba16f', formatName: 'RGBA16F', sizing: 'fixed-size' },
        { format: 'rgba32f', formatName: 'RGBA32F', sizing: 'fixed-size' },
        { format: 'rgba16f', formatName: 'RGBA16F', sizing: 'canvas-matched' },
        { format: 'rgba32f', formatName: 'RGBA32F', sizing: 'canvas-matched' },
    ] as const)(
        'fails $sizing $format construction with an explicit error when EXT_color_buffer_float is unavailable',
        ({ format, formatName, sizing }) => {
            const mock = createMockWebGl2({ hasColorBufferFloatExtension: false });
            const resource: ResourceDescription =
                sizing === 'canvas-matched'
                    ? { id: 'state', canvasMatched: true, wrap: 'clamp', format }
                    : { id: 'state', width: 1, height: 1, wrap: 'clamp', format };

            expect(
                () =>
                    new PipelineRuntime({
                        gl: mock.gl,
                        description: { resources: [resource], passes: [] },
                    }),
            ).toThrow(new RegExp(`Resource "state".*${formatName}.*EXT_color_buffer_float`, 'u'));
            expect(mock.textureUploads).toHaveLength(0);
            expect(mock.deletions.vertexArrays).toHaveLength(1);
        },
    );

    it('does not require EXT_color_buffer_float for RGBA8 and RG32F resources', () => {
        const mock = createMockWebGl2({ hasColorBufferFloatExtension: false });
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            description: {
                resources: [
                    { id: 'state', width: 1, height: 1, wrap: 'clamp' },
                    { id: 'samples', width: 1, height: 1, wrap: 'clamp', format: 'rg32f' },
                ],
                passes: [],
            },
        });

        expect(mock.calls.filter((call) => call.method === 'getExtension')).toHaveLength(0);
        runtime.dispose();
    });

    it.each(['alpha', 'additive', 'min'] as const)(
        'requires EXT_float_blend for %s blending into an RGBA32F target',
        (blend) => {
            const mock = createMockWebGl2({ hasFloatBlendExtension: false });

            expect(
                () =>
                    new PipelineRuntime({
                        gl: mock.gl,
                        description: {
                            resources: [
                                {
                                    id: 'state',
                                    width: 1,
                                    height: 1,
                                    wrap: 'clamp',
                                    format: 'rgba32f',
                                },
                            ],
                            passes: [
                                {
                                    id: 'draw',
                                    cadence: 'frame',
                                    fragmentShader: '',
                                    target: { resource: 'state' },
                                    blend,
                                },
                            ],
                        },
                    }),
            ).toThrow(/Pass "draw".*RGBA32F.*EXT_float_blend/u);
            expect(mock.textureUploads).toHaveLength(0);
            expect(mock.deletions.vertexArrays).toHaveLength(1);
        },
    );

    it('does not require EXT_float_blend without blending into an RGBA32F target', () => {
        const mock = createMockWebGl2({ hasFloatBlendExtension: false });
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            description: {
                resources: [
                    { id: 'float', width: 1, height: 1, wrap: 'clamp', format: 'rgba32f' },
                    { id: 'half', width: 1, height: 1, wrap: 'clamp', format: 'rgba16f' },
                ],
                passes: [
                    {
                        id: 'unblended-float',
                        cadence: 'frame',
                        fragmentShader: '',
                        target: { resource: 'float' },
                    },
                    {
                        id: 'additive-half',
                        cadence: 'frame',
                        fragmentShader: '',
                        target: { resource: 'half' },
                        blend: 'additive',
                    },
                ],
            },
        });

        expect(
            mock.calls.filter((call) => call.method === 'getExtension').map((call) => call.args[0]),
        ).toEqual(['EXT_color_buffer_float']);
        runtime.dispose();
    });

    it('rejects invalid upload dimensions before any texture mutation', () => {
        const { runtime, textureUploads } = createRuntime({
            resources: [{ id: 'samples', width: 1, height: 1, wrap: 'clamp', format: 'rg32f' }],
            passes: [],
        });
        const initialUploads = textureUploads.length;

        for (const [width, height] of [
            [0, 1],
            [-1, 1],
            [1.5, 1],
            [Number.NaN, 1],
        ] as const) {
            expect(() =>
                runtime.uploadResource('samples', new Float32Array(2), width, height),
            ).toThrow(/positive integer dimensions/u);
        }

        expect(textureUploads).toHaveLength(initialUploads);
        runtime.dispose();
    });

    it('applies nearest filtering by default and linear filtering to RGBA8 resources', () => {
        const mock = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            description: {
                resources: [
                    { id: 'nearest', width: 1, height: 1, wrap: 'clamp' },
                    { id: 'linear', width: 1, height: 1, wrap: 'clamp', filter: 'linear' },
                ],
                passes: [],
            },
        });

        expect(minFilterModes(mock)).toEqual([
            mock.gl.NEAREST,
            mock.gl.NEAREST,
            mock.gl.LINEAR,
            mock.gl.LINEAR,
        ]);
        runtime.dispose();
    });

    it('leaves fixed resources alone when no canvas-matched resource needs resizing', () => {
        const mock = createMockWebGl2();
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            description: {
                resources: [{ id: 'fixed', width: 1, height: 1, wrap: 'clamp' }],
                passes: [],
            },
        });

        Object.assign(mock.gl, { drawingBufferWidth: 0, drawingBufferHeight: 0 });

        expect(runtime.resizeCanvasMatchedResources()).toBe(false);
        expect(mock.textureUploads).toHaveLength(2);
        runtime.dispose();
    });

    it('reallocates canvas-matched resources to the drawing buffer and re-arms init passes', () => {
        const mock = createMockWebGl2();
        const onInvalidate = vi.fn<() => void>();
        const runtime = new PipelineRuntime({
            gl: mock.gl,
            onInvalidate,
            description: {
                resources: [{ id: 'main', canvasMatched: true, wrap: 'clamp' }],
                passes: [
                    {
                        id: 'seed',
                        cadence: 'init',
                        fragmentShader: '',
                        target: { resource: 'main' },
                    },
                    {
                        id: 'draw',
                        cadence: 'frame',
                        fragmentShader: 'uniform vec2 uTargetResolution;',
                        target: { resource: 'main' },
                    },
                ],
            },
        });

        expect(mock.textureUploads.map((upload) => [upload.width, upload.height])).toEqual([
            [100, 100],
            [100, 100],
        ]);

        expect(runtime.resizeCanvasMatchedResources()).toBe(false);
        Object.assign(mock.gl, { drawingBufferWidth: 160, drawingBufferHeight: 90 });
        expect(runtime.resizeCanvasMatchedResources()).toBe(true);
        expect(onInvalidate).toHaveBeenCalledOnce();
        expect(
            mock.textureUploads.slice(-2).map((upload) => [upload.width, upload.height]),
        ).toEqual([
            [160, 90],
            [160, 90],
        ]);

        runtime.render(0);
        expect(mock.draws.map((draw) => draw.shader)).toEqual([
            '',
            'uniform vec2 uTargetResolution;',
        ]);
        expect(mock.uniformUploads.at(-1)).toEqual({
            name: 'uTargetResolution',
            values: [160, 90],
        });
        runtime.dispose();
    });

    it.each([
        {
            format: 'rgba16f',
            filter: 'linear',
            internalFormat: (gl: WebGL2RenderingContext) => gl.RGBA16F,
            expectedFilter: (gl: WebGL2RenderingContext) => gl.LINEAR,
        },
        {
            format: 'rgba32f',
            filter: undefined,
            internalFormat: (gl: WebGL2RenderingContext) => gl.RGBA32F,
            expectedFilter: (gl: WebGL2RenderingContext) => gl.NEAREST,
        },
    ] as const)(
        'sizes a canvas-matched $format resource from the drawing buffer and reallocates it on resize at the new target resolution',
        ({ format, filter, internalFormat, expectedFilter }) => {
            const mock = createMockWebGl2();
            const onInvalidate = vi.fn<() => void>();
            const runtime = new PipelineRuntime({
                gl: mock.gl,
                onInvalidate,
                description: {
                    resources: [
                        {
                            id: 'state',
                            canvasMatched: true,
                            wrap: 'clamp',
                            format,
                            ...(filter === undefined ? {} : { filter }),
                        },
                    ],
                    passes: [
                        {
                            id: 'write',
                            cadence: 'frame',
                            fragmentShader: 'uniform vec2 uTargetResolution;',
                            target: { resource: 'state' },
                        },
                        {
                            id: 'read',
                            cadence: 'frame',
                            fragmentShader: 'uniform sampler2D uState;',
                            reads: [{ uniform: 'uState', resource: 'state' }],
                            target: 'screen',
                        },
                    ],
                },
            });

            expect(textureUploadTuples(mock)).toEqual([
                [internalFormat(mock.gl), 100, 100, mock.gl.RGBA, mock.gl.FLOAT],
                [internalFormat(mock.gl), 100, 100, mock.gl.RGBA, mock.gl.FLOAT],
            ]);
            expect(minFilterModes(mock)).toEqual([
                expectedFilter(mock.gl),
                expectedFilter(mock.gl),
            ]);

            expect(runtime.resizeCanvasMatchedResources()).toBe(false);
            runtime.render(0);
            expect(mock.uniformUploads).toEqual([
                { name: 'uTargetResolution', values: [100, 100] },
                { name: 'uState', values: [0] },
            ]);
            const initialWrite = mock.draws[0];

            expect(initialWrite?.targetTextureId).not.toBeNull();
            expect(mock.draws[1]?.textureUnitIds.get(0)).toBe(initialWrite?.targetTextureId);

            Object.assign(mock.gl, { drawingBufferWidth: 160, drawingBufferHeight: 90 });
            expect(runtime.resizeCanvasMatchedResources()).toBe(true);
            expect(onInvalidate).toHaveBeenCalledOnce();
            expect(mock.deletions.textures).toHaveLength(2);
            expect(textureUploadTuples(mock).slice(-2)).toEqual([
                [internalFormat(mock.gl), 160, 90, mock.gl.RGBA, mock.gl.FLOAT],
                [internalFormat(mock.gl), 160, 90, mock.gl.RGBA, mock.gl.FLOAT],
            ]);
            expect(minFilterModes(mock).slice(-2)).toEqual([
                expectedFilter(mock.gl),
                expectedFilter(mock.gl),
            ]);

            mock.draws.length = 0;
            mock.uniformUploads.length = 0;
            runtime.render(0);

            expect(mock.uniformUploads).toEqual([
                { name: 'uTargetResolution', values: [160, 90] },
                { name: 'uState', values: [0] },
            ]);
            const resizedWrite = mock.draws[0];

            expect(resizedWrite?.targetTextureId).not.toBeNull();
            expect(resizedWrite?.targetTextureId).not.toBe(initialWrite?.targetTextureId);
            expect(mock.draws[1]?.textureUnitIds.get(0)).toBe(resizedWrite?.targetTextureId);
            expect(mock.draws[1]?.targetTextureId).toBeNull();

            runtime.dispose();
        },
    );

    it('rejects uploads to non-data resources', () => {
        const { runtime } = createRuntime({
            resources: [{ id: 'state', width: 1, height: 1, wrap: 'clamp' }],
            passes: [],
        });

        expect(() => runtime.uploadResource('state', new Float32Array(2), 1, 1)).toThrow(
            /not a data resource/u,
        );
        runtime.dispose();
    });

    it('releases every GPU resource exactly once and makes rendering after disposal a no-op', () => {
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
        expect(() => runtime.render(0)).not.toThrow();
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
        ).toThrow(/Shader compilation failed \(broken\): mock shader compilation error/u);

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
        ).toThrow(/Incomplete framebuffer for resource "state"/u);

        expect(mock.deletions.textures).toHaveLength(1);
        expect(mock.deletions.framebuffers).toHaveLength(1);
        expect(mock.deletions.vertexArrays).toHaveLength(1);
    });
});
