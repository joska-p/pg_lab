/**
 * One-shot WebGL2 render of a randomart Shadertoy image shader into an `OffscreenCanvas`. It is
 * independent of the displayed canvas, so the output size is free and no `preserveDrawingBuffer` is
 * needed on the live surface.
 */

import { wrapShadertoyFragment } from '@repo/glaze/core/shadertoy/wrap';

export interface OffscreenRenderOptions {
    /** Complete Shadertoy fragment shader produced by randomart-core's `compile`. */
    readonly fragmentShader: string;
    /** Value of `iTime`, in seconds. */
    readonly time: number;
    /** Requested side of the square output, in pixels. */
    readonly size: number;
}

const FULLSCREEN_VERTEX_SHADER = `#version 300 es
void main() {
    vec2 position = vec2(
        float((gl_VertexID & 1) << 2) - 1.0,
        float((gl_VertexID & 2) << 1) - 1.0
    );
    gl_Position = vec4(position, 0.0, 1.0);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
    const shader = gl.createShader(type);
    if (!shader) {
        throw new Error('Failed to create shader');
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader) ?? 'unknown error';
        gl.deleteShader(shader);
        throw new Error(`Shader compilation failed: ${log}`);
    }
    return shader;
}

/** Largest usable square side: the request, capped by every viewport limit, at least 1. */
export function clampExportSize(requested: number, limits: ArrayLike<number>): number {
    let side = requested;

    for (let index = 0; index < limits.length; index++) {
        const limit = limits[index];

        if (limit !== undefined && limit < side) {
            side = limit;
        }
    }

    return Math.max(1, Math.floor(side));
}

/** Render the shader once and encode the result as a PNG. Failures are thrown. */
export async function renderToBlob(options: OffscreenRenderOptions): Promise<Blob> {
    const canvas = new OffscreenCanvas(1, 1);
    // It is safe to keep the drawing buffer because this drawing context is used for a single frame only.
    const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: true,
    });
    if (gl === null) {
        throw new Error('PNG export failed: WebGL2 is not available on an OffscreenCanvas');
    }

    let program: WebGLProgram | null = null;
    try {
        const limitsParam = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
        const limits: ArrayLike<number> =
            limitsParam instanceof Int32Array || limitsParam instanceof Float32Array
                ? limitsParam
                : [1, 1];
        const side = clampExportSize(options.size, limits);
        canvas.width = side;
        canvas.height = side;
        if (gl.drawingBufferWidth !== side || gl.drawingBufferHeight !== side) {
            throw new Error(
                `PNG export failed: the GPU cannot allocate a ${side}px drawing buffer`,
            );
        }

        const vertexShader = compileShader(gl, gl.VERTEX_SHADER, FULLSCREEN_VERTEX_SHADER);
        const fragmentShader = compileShader(
            gl,
            gl.FRAGMENT_SHADER,
            wrapShadertoyFragment(options.fragmentShader),
        );
        program = gl.createProgram();
        if (!program) {
            throw new Error('PNG export failed: unable to create WebGL program');
        }
        gl.attachShader(program, vertexShader);
        gl.attachShader(program, fragmentShader);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            const log = gl.getProgramInfoLog(program) ?? 'unknown error';
            throw new Error(`PNG export failed: program linking failed: ${log}`);
        }

        gl.useProgram(program);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, side, side);

        const iResolutionLoc = gl.getUniformLocation(program, 'iResolution');
        const iTimeLoc = gl.getUniformLocation(program, 'iTime');
        if (iResolutionLoc !== null) {
            gl.uniform3f(iResolutionLoc, side, side, 1);
        }
        if (iTimeLoc !== null) {
            gl.uniform1f(iTimeLoc, options.time);
        }

        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // We wait for the image to be created before closing the drawing context.
        return await canvas.convertToBlob({ type: 'image/png' });
    } finally {
        if (program) {
            gl.deleteProgram(program);
        }
        gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
}
