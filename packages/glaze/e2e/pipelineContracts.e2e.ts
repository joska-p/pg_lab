import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import type { PipelineRuntime } from '../src/core/pipeline/PipelineRuntime.ts';

type PipelineRuntimeConstructor = typeof PipelineRuntime;

declare global {
    interface Window {
        glazeE4PipelineRuntime: PipelineRuntimeConstructor;
        glazeE4Gl: WebGL2RenderingContext;
    }
}

const RUNTIME_MODULE = '/src/core/pipeline/PipelineRuntime.ts';

async function createContext(page: Page, width = 4, height = 2) {
    await page.goto('/');
    await page.evaluate(
        async ({ modulePath, width, height }) => {
            // Browser test boundary: Vite must load the source module inside the evaluated page;
            // a Node-side static import cannot inject its class into the browser realm.
            const { PipelineRuntime } = await import(/* @vite-ignore */ modulePath);
            const canvas = document.createElement('canvas');

            canvas.width = width;
            canvas.height = height;
            const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true });

            if (!gl) {
                throw new Error('WebGL2 is unavailable.');
            }

            window.glazeE4PipelineRuntime = PipelineRuntime;
            window.glazeE4Gl = gl;
        },
        { modulePath: RUNTIME_MODULE, width, height },
    );
}

const HEADER = `#version 300 es
precision highp float;
precision highp sampler2D;
out vec4 fragColor;
`;

test.describe('W5 pipeline pixels and GPU evidence', () => {
    test('reads back evolving ping-pong pixels and straight-alpha blend output', async ({
        page,
    }) => {
        await createContext(page, 1, 1);
        const pixels = await page.evaluate((HEADER) => {
            const { glazeE4PipelineRuntime: PipelineRuntime, glazeE4Gl: gl } = window;
            const runtime = new PipelineRuntime({
                gl,
                description: {
                    resources: [{ id: 'state', width: 1, height: 1, wrap: 'clamp' }],
                    passes: [
                        {
                            id: 'init',
                            cadence: 'init',
                            target: { resource: 'state' },
                            fragmentShader: `${HEADER} void main() { fragColor = vec4(0.0); }`,
                        },
                        {
                            id: 'tick',
                            cadence: 'tick',
                            target: { resource: 'state' },
                            reads: [{ uniform: 'uState', resource: 'state' }],
                            fragmentShader: `${HEADER}
                                uniform sampler2D uState;
                                void main() {
                                    float r = texelFetch(uState, ivec2(0), 0).r;
                                    fragColor = vec4(r + 0.25, 0.0, 0.0, 1.0);
                                }`,
                        },
                        {
                            id: 'display',
                            cadence: 'frame',
                            target: 'screen',
                            reads: [{ uniform: 'uState', resource: 'state' }],
                            fragmentShader: `${HEADER}
                                uniform sampler2D uState;
                                void main() { fragColor = texelFetch(uState, ivec2(0), 0); }`,
                        },
                    ],
                },
            });
            const pixel = new Uint8Array(4);

            runtime.render(1);
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            const first = [...pixel];

            runtime.render(1);
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            const second = [...pixel];

            runtime.dispose();

            const blend = new PipelineRuntime({
                gl,
                description: {
                    passes: [
                        {
                            id: 'background',
                            cadence: 'frame',
                            target: 'screen',
                            fragmentShader: `${HEADER} void main() { fragColor = vec4(1.0, 0.0, 0.0, 1.0); }`,
                        },
                        {
                            id: 'overlay',
                            cadence: 'frame',
                            target: 'screen',
                            blend: 'alpha',
                            fragmentShader: `${HEADER} void main() { fragColor = vec4(0.0, 0.0, 1.0, 0.5); }`,
                        },
                    ],
                },
            });

            blend.render(0);
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            const blended = [...pixel];

            blend.dispose();

            return { first, second, blended };
        }, HEADER);

        expect(pixels.first).toEqual([64, 0, 0, 255]);
        expect(pixels.second).toEqual([128, 0, 0, 255]);
        expect(pixels.blended).toEqual([128, 0, 128, 255]);
    });

    test('honors per-pass uTargetResolution, viewport, wrap and nearest/linear filtering', async ({
        page,
    }) => {
        await createContext(page);
        const result = await page.evaluate((HEADER) => {
            const { glazeE4PipelineRuntime: PipelineRuntime, glazeE4Gl: gl } = window;
            const runtime = new PipelineRuntime({
                gl,
                description: {
                    resources: [{ id: 'small', width: 2, height: 1, wrap: 'clamp' }],
                    passes: [
                        {
                            id: 'offscreen',
                            cadence: 'frame',
                            target: { resource: 'small' },
                            fragmentShader: `${HEADER}
                                uniform vec2 uTargetResolution;
                                void main() {
                                    // Readback samples the far texel: a smaller viewport leaves
                                    // it unwritten and fails the assertion below.
                                    fragColor = vec4(
                                        gl_FragCoord.x > 1.0 ? uTargetResolution.x / 4.0 : 0.0,
                                        0.0,
                                        0.0,
                                        1.0
                                    );
                                }`,
                        },
                        {
                            id: 'screen',
                            cadence: 'frame',
                            target: 'screen',
                            reads: [{ uniform: 'uSmall', resource: 'small' }],
                            fragmentShader: `${HEADER}
                                uniform sampler2D uSmall;
                                uniform vec2 uTargetResolution;
                                void main() {
                                    float r = texelFetch(uSmall, ivec2(1, 0), 0).r;
                                    fragColor = vec4(r, uTargetResolution.y / 4.0, 0.0, 1.0);
                                }`,
                        },
                    ],
                },
            });

            runtime.render(0);
            const pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);

            gl.readPixels(0, 0, 4, 2, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
            runtime.dispose();

            const sampling = new PipelineRuntime({
                gl,
                description: {
                    resources: [
                        { id: 'nearest', width: 2, height: 1, wrap: 'repeat' },
                        { id: 'linear', width: 2, height: 1, wrap: 'clamp', filter: 'linear' },
                    ],
                    passes: [
                        ...(['nearest', 'linear'] as const).map((id) => ({
                            id: `init-${id}`,
                            cadence: 'init' as const,
                            target: { resource: id },
                            fragmentShader: `${HEADER}
                                void main() { fragColor = vec4(gl_FragCoord.x < 1.0 ? 1.0 : 0.0, 0.0, 0.0, 1.0); }`,
                        })),
                        {
                            id: 'filter',
                            cadence: 'frame',
                            target: 'screen',
                            reads: [
                                { uniform: 'uNearest', resource: 'nearest' },
                                { uniform: 'uLinear', resource: 'linear' },
                            ],
                            fragmentShader: `${HEADER}
                                uniform sampler2D uNearest;
                                uniform sampler2D uLinear;
                                void main() {
                                    fragColor = vec4(
                                        texture(uNearest, vec2(0.5)).r,
                                        texture(uLinear, vec2(0.5)).r,
                                        texture(uNearest, vec2(1.25, 0.5)).r,
                                        1.0
                                    );
                                }`,
                        },
                    ],
                },
            });

            sampling.render(0);
            const sample = new Uint8Array(4);

            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sample);
            sampling.dispose();

            return {
                targetPixels: [...pixels],
                sampled: [...sample],
                error: gl.getError(),
            };
        }, HEADER);

        expect([...result.targetPixels]).toEqual(
            Array.from({ length: 8 }, () => [128, 128, 0, 255]).flat(),
        );
        expect(result.sampled).toEqual([0, 128, 255, 255]);
        expect(result.error).toBe(0);
    });

    test('reads RG32F uploads and disposes without residual GL errors', async ({ page }) => {
        await createContext(page, 1, 1);
        const result = await page.evaluate((HEADER) => {
            const { glazeE4PipelineRuntime: PipelineRuntime, glazeE4Gl: gl } = window;
            const runtime = new PipelineRuntime({
                gl,
                description: {
                    resources: [
                        { id: 'samples', width: 1, height: 1, wrap: 'clamp', format: 'rg32f' },
                    ],
                    passes: [
                        {
                            id: 'display',
                            cadence: 'frame',
                            target: 'screen',
                            reads: [{ uniform: 'uSamples', resource: 'samples' }],
                            fragmentShader: `${HEADER}
                                uniform sampler2D uSamples;
                                void main() {
                                    vec2 texel = texelFetch(uSamples, ivec2(0), 0).rg;
                                    fragColor = vec4(texel, 0.0, 1.0);
                                }`,
                        },
                    ],
                },
            });

            runtime.uploadResource('samples', new Float32Array([0.25, 0.5]), 1, 1);
            runtime.render(0);
            const pixel = new Uint8Array(4);

            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            runtime.dispose();

            return { pixel: [...pixel], error: gl.getError() };
        }, HEADER);

        expect(result.pixel).toEqual([64, 128, 0, 255]);
        expect(result.error).toBe(0);
    });

    test('reads back non-clamped RGBA16F and RGBA32F values through offscreen passes', async ({
        page,
    }) => {
        await createContext(page, 1, 1);
        const result = await page.evaluate((HEADER) => {
            const { glazeE4PipelineRuntime: PipelineRuntime, glazeE4Gl: gl } = window;
            const cases = [
                { format: 'rgba16f', value: '3.5', linearFiltered: true },
                { format: 'rgba32f', value: '123.456', linearFiltered: false },
            ] as const;

            return cases.map(({ format, value, linearFiltered }) => {
                const runtime = new PipelineRuntime({
                    gl,
                    description: {
                        resources: [
                            {
                                id: 'state',
                                width: 1,
                                height: 1,
                                wrap: 'clamp',
                                format,
                                ...(linearFiltered ? { filter: 'linear' as const } : {}),
                            },
                        ],
                        passes: [
                            {
                                id: 'write',
                                cadence: 'frame',
                                target: { resource: 'state' },
                                fragmentShader: `${HEADER}
                                    void main() { fragColor = vec4(${value}, -${value}, 0.0, 1.0); }`,
                            },
                            {
                                id: 'read',
                                cadence: 'frame',
                                target: 'screen',
                                reads: [{ uniform: 'uState', resource: 'state' }],
                                fragmentShader: `${HEADER}
                                    uniform sampler2D uState;
                                    void main() {
                                        vec4 texel = ${linearFiltered ? 'texture(uState, vec2(0.5))' : 'texelFetch(uState, ivec2(0), 0)'};
                                        fragColor = vec4(texel.r / ${value}, -texel.g / ${value}, 0.0, 1.0);
                                    }`,
                            },
                        ],
                    },
                });

                runtime.render(0);
                const pixel = new Uint8Array(4);

                gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
                runtime.dispose();

                return { pixel: [...pixel], error: gl.getError() };
            });
        }, HEADER);

        for (const { pixel, error } of result) {
            expect(error).toBe(0);
            expect(pixel[0]).toBeGreaterThanOrEqual(254);
            expect(pixel[1]).toBeGreaterThanOrEqual(254);
            expect(pixel.slice(2)).toEqual([0, 255]);
        }
    });

    test('renders into canvas-matched float resources before and after a drawing-buffer resize', async ({
        page,
    }) => {
        await createContext(page, 2, 2);
        const result = await page.evaluate((HEADER) => {
            const { glazeE4PipelineRuntime: PipelineRuntime, glazeE4Gl: gl } = window;
            const cases = [{ format: 'rgba16f' }, { format: 'rgba32f' }] as const;

            return cases.map(({ format }) => {
                gl.canvas.width = 2;
                gl.canvas.height = 2;
                const runtime = new PipelineRuntime({
                    gl,
                    description: {
                        resources: [{ id: 'state', canvasMatched: true, wrap: 'clamp', format }],
                        passes: [
                            {
                                id: 'write',
                                cadence: 'frame',
                                target: { resource: 'state' },
                                fragmentShader: `${HEADER}
                                    uniform vec2 uTargetResolution;
                                    void main() {
                                        fragColor = vec4(
                                            uTargetResolution.x,
                                            uTargetResolution.y,
                                            3.5,
                                            -3.5
                                        );
                                    }`,
                            },
                            {
                                id: 'read',
                                cadence: 'frame',
                                target: 'screen',
                                reads: [{ uniform: 'uState', resource: 'state' }],
                                fragmentShader: `${HEADER}
                                    uniform sampler2D uState;
                                    uniform vec2 uTargetResolution;
                                    void main() {
                                        vec4 texel = texelFetch(
                                            uState,
                                            ivec2(uTargetResolution) - ivec2(1),
                                            0
                                        );
                                        fragColor = vec4(
                                            texel.r / 8.0,
                                            texel.g / 8.0,
                                            texel.b / 3.5,
                                            -texel.a / 3.5
                                        );
                                    }`,
                            },
                        ],
                    },
                });

                function readScreenPixel(width: number, height: number): number[] {
                    const pixels = new Uint8Array(width * height * 4);

                    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

                    return [...pixels].slice(0, 4);
                }

                runtime.render(0);
                const before = readScreenPixel(2, 2);

                gl.canvas.width = 4;
                gl.canvas.height = 4;
                const isResized = runtime.resizeCanvasMatchedResources();

                runtime.render(0);
                const after = readScreenPixel(4, 4);
                const error = gl.getError();

                runtime.dispose();

                return { format, before, after, isResized, error };
            });
        }, HEADER);

        for (const { format, before, after, isResized, error } of result) {
            expect(isResized, `${format} reallocates on drawing-buffer resize`).toBe(true);
            expect(before, `${format} renders at 2x2 before resize`).toEqual([64, 64, 255, 255]);
            expect(after, `${format} renders at 4x4 after resize`).toEqual([128, 128, 255, 255]);
            expect(error, `${format} leaves no GL error`).toBe(0);
        }
    });

    test('includes real compile and link logs in construction errors', async ({ page }) => {
        await createContext(page, 1, 1);
        const result = await page.evaluate((HEADER) => {
            const { glazeE4PipelineRuntime: PipelineRuntime, glazeE4Gl: gl } = window;

            function readConstructionError(fragmentShader: string): string {
                try {
                    const runtime = new PipelineRuntime({
                        gl,
                        description: {
                            passes: [
                                {
                                    id: 'broken',
                                    cadence: 'frame',
                                    target: 'screen',
                                    fragmentShader,
                                },
                            ],
                        },
                    });

                    runtime.dispose();

                    return '';
                } catch (error) {
                    return error instanceof Error ? error.message : String(error);
                }
            }

            return {
                compile: readConstructionError(`${HEADER} this is not valid GLSL;`),
                link: readConstructionError(
                    `${HEADER} in vec4 vMissing; void main() { fragColor = vMissing; }`,
                ),
            };
        }, HEADER);

        expect(result.compile).toMatch(/Shader compilation failed \(broken\): .+/u);
        expect(result.link).toMatch(/Program linking failed \(broken\): .+/u);
    });

    test('scatters one point per source texel with additive blending', async ({ page }) => {
        await createContext(page, 2, 1);
        const result = await page.evaluate((HEADER) => {
            const { glazeE4PipelineRuntime: PipelineRuntime, glazeE4Gl: gl } = window;
            const runtime = new PipelineRuntime({
                gl,
                description: {
                    resources: [
                        { id: 'source', width: 4, height: 1, wrap: 'clamp', format: 'rgba32f' },
                        { id: 'counts', width: 2, height: 1, wrap: 'clamp', format: 'rgba32f' },
                    ],
                    passes: [
                        {
                            id: 'clear',
                            cadence: 'init',
                            target: { resource: 'counts' },
                            fragmentShader: `${HEADER} void main() { fragColor = vec4(0.0); }`,
                        },
                        {
                            id: 'scatter',
                            cadence: 'frame',
                            target: { resource: 'counts' },
                            blend: 'additive',
                            draw: {
                                mode: 'points',
                                source: 'source',
                                vertexShader: `#version 300 es
                                    precision highp float;
                                    void main() {
                                        float x = gl_VertexID % 2 == 0 ? -0.5 : 0.5;
                                        gl_Position = vec4(x, 0.0, 0.0, 1.0);
                                        gl_PointSize = 1.0;
                                    }`,
                            },
                            fragmentShader: `${HEADER} void main() { fragColor = vec4(1.0); }`,
                        },
                        {
                            id: 'display',
                            cadence: 'frame',
                            target: 'screen',
                            reads: [{ uniform: 'uCounts', resource: 'counts' }],
                            fragmentShader: `${HEADER}
                                uniform sampler2D uCounts;
                                void main() {
                                    fragColor = texelFetch(uCounts, ivec2(gl_FragCoord.xy), 0) / 4.0;
                                }`,
                        },
                    ],
                },
            });

            runtime.render(0);
            const pixels = new Uint8Array(8);

            gl.readPixels(0, 0, 2, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
            const glError = gl.getError();

            runtime.dispose();

            return { pixels: [...pixels], glError };
        }, HEADER);

        expect(result.glError).toBe(0);
        expect(result.pixels).toEqual([128, 128, 128, 128, 128, 128, 128, 128]);
    });
});
