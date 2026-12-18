import { describe, expect, it } from 'vite-plus/test';

import { PipelineRuntime } from './PipelineRuntime.ts';
import type { PipelineDescription } from './types.ts';

type GlEvent =
    | { type: 'enable'; cap: number }
    | { type: 'disable'; cap: number }
    | { type: 'blendEquation'; mode: number }
    | { type: 'blendFuncSeparate'; args: [number, number, number, number] }
    | { type: 'drawArrays' };

function createMockGl(): { gl: WebGL2RenderingContext; events: GlEvent[] } {
    const events: GlEvent[] = [];

    const gl = {
        VERTEX_SHADER: 0x8b31,
        FRAGMENT_SHADER: 0x8b30,
        COMPILE_STATUS: 0x8b81,
        LINK_STATUS: 0x8b82,
        ACTIVE_UNIFORMS: 0x8b86,
        MAX_TEXTURE_IMAGE_UNITS: 0x8872,
        TEXTURE_2D: 0x0de1,
        TEXTURE0: 0x84c0,
        TEXTURE_MIN_FILTER: 0x2801,
        TEXTURE_MAG_FILTER: 0x2800,
        TEXTURE_WRAP_S: 0x2802,
        TEXTURE_WRAP_T: 0x2803,
        NEAREST: 0x2600,
        LINEAR: 0x2601,
        REPEAT: 0x2901,
        CLAMP_TO_EDGE: 0x812f,
        RGBA8: 0x8058,
        RGBA: 0x1908,
        UNSIGNED_BYTE: 0x1401,
        FRAMEBUFFER: 0x8d40,
        COLOR_ATTACHMENT0: 0x8ce0,
        FRAMEBUFFER_COMPLETE: 0x8cd5,
        TRIANGLES: 0x0004,
        BLEND: 0x0be2,
        FUNC_ADD: 0x8006,
        MIN: 0x8007,
        SRC_ALPHA: 0x0302,
        ONE_MINUS_SRC_ALPHA: 0x0303,
        ONE: 1,
        drawingBufferWidth: 100,
        drawingBufferHeight: 100,
        createVertexArray: () => ({}),
        bindVertexArray: () => {},
        deleteVertexArray: () => {},
        createTexture: () => ({}),
        bindTexture: () => {},
        texImage2D: () => {},
        texParameteri: () => {},
        deleteTexture: () => {},
        createFramebuffer: () => ({}),
        bindFramebuffer: () => {},
        framebufferTexture2D: () => {},
        checkFramebufferStatus: () => 0x8cd5,
        deleteFramebuffer: () => {},
        createShader: () => ({}),
        shaderSource: () => {},
        compileShader: () => {},
        getShaderParameter: () => true,
        getShaderInfoLog: () => '',
        deleteShader: () => {},
        createProgram: () => ({}),
        attachShader: () => {},
        linkProgram: () => {},
        getProgramParameter: (_program: unknown, pname: number) => (pname === 0x8b82 ? true : 0),
        getProgramInfoLog: () => '',
        deleteProgram: () => {},
        getParameter: () => 16,
        useProgram: () => {},
        activeTexture: () => {},
        viewport: () => {},
        enable: (cap: number) => {
            events.push({ type: 'enable', cap });
        },
        disable: (cap: number) => {
            events.push({ type: 'disable', cap });
        },
        blendEquation: (mode: number) => {
            events.push({ type: 'blendEquation', mode });
        },
        blendFuncSeparate: (
            sfactorRgb: number,
            dfactorRgb: number,
            sfactorAlpha: number,
            dfactorAlpha: number,
        ) => {
            events.push({
                type: 'blendFuncSeparate',
                args: [sfactorRgb, dfactorRgb, sfactorAlpha, dfactorAlpha],
            });
        },
        drawArrays: () => {
            events.push({ type: 'drawArrays' });
        },
    };

    // Boundary cast: minimal WebGL2 stub for unit-testing PipelineRuntime without a browser context.
    return { gl: gl as unknown as WebGL2RenderingContext, events };
}

describe('PipelineRuntime blend', () => {
    it('applies straight-alpha blending per pass without leaking state across passes or frames', () => {
        const { gl, events } = createMockGl();
        const description: PipelineDescription = {
            passes: [
                { id: 'base', cadence: 'frame', fragmentShader: '', target: 'screen' },
                {
                    id: 'overlay',
                    cadence: 'frame',
                    fragmentShader: '',
                    target: 'screen',
                    blend: 'alpha',
                },
            ],
        };

        const runtime = new PipelineRuntime({ gl, description });

        runtime.render(0);

        expect(events).toEqual([
            { type: 'disable', cap: gl.BLEND },
            { type: 'drawArrays' },
            { type: 'enable', cap: gl.BLEND },
            { type: 'blendEquation', mode: gl.FUNC_ADD },
            {
                type: 'blendFuncSeparate',
                args: [gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA],
            },
            { type: 'drawArrays' },
            { type: 'disable', cap: gl.BLEND },
        ]);

        events.length = 0;
        runtime.render(0);
        expect(events[0]).toEqual({ type: 'disable', cap: gl.BLEND });

        runtime.dispose();
    });

    it('allows blend on a non-feedback resource target', () => {
        const { gl, events } = createMockGl();
        const description: PipelineDescription = {
            resources: [{ id: 'layer', width: 4, height: 4, wrap: 'clamp' }],
            passes: [
                {
                    id: 'overlay',
                    cadence: 'frame',
                    fragmentShader: '',
                    target: { resource: 'layer' },
                    blend: 'alpha',
                },
            ],
        };

        const runtime = new PipelineRuntime({ gl, description });

        runtime.render(0);

        expect(events).toEqual([
            { type: 'enable', cap: gl.BLEND },
            { type: 'blendEquation', mode: gl.FUNC_ADD },
            {
                type: 'blendFuncSeparate',
                args: [gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA],
            },
            { type: 'drawArrays' },
            { type: 'disable', cap: gl.BLEND },
        ]);

        runtime.dispose();
    });

    it('rejects blend on a feedback pass that reads its own target', () => {
        const { gl } = createMockGl();
        const description: PipelineDescription = {
            resources: [{ id: 'state', width: 4, height: 4, wrap: 'repeat' }],
            passes: [
                {
                    id: 'step',
                    cadence: 'tick',
                    fragmentShader: '',
                    reads: [{ uniform: 'uState', resource: 'state' }],
                    target: { resource: 'state' },
                    blend: 'alpha',
                },
            ],
        };

        expect(() => new PipelineRuntime({ gl, description })).toThrow(/reads its own target/u);
    });

    it('rejects blend on an init cadence pass', () => {
        const { gl } = createMockGl();
        const description: PipelineDescription = {
            resources: [{ id: 'state', width: 4, height: 4, wrap: 'repeat' }],
            passes: [
                {
                    id: 'seed',
                    cadence: 'init',
                    fragmentShader: '',
                    target: { resource: 'state' },
                    blend: 'alpha',
                },
            ],
        };

        expect(() => new PipelineRuntime({ gl, description })).toThrow(/cadence "init"/u);
    });
});
