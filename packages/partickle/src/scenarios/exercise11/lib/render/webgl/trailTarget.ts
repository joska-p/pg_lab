import type { Rgb } from '../../core/color';

export function trailFade(dt: number, persistence: number): number {
    return persistence > 0 ? Math.exp(-dt / persistence) : 0;
}

export interface TrailTarget {
    resize: (pixelWidth: number, pixelHeight: number) => void;
    begin: (fade: number, background: Rgb) => void;
    present: () => void;
    dispose: () => void;
}

const VERTEX = `#version 300 es
precision highp float;
in vec2 a_position;
out vec2 v_uv;
void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
uniform sampler2D u_texture;
uniform vec3 u_background;
uniform float u_fade;
in vec2 v_uv;
out vec4 fragColor;
void main() {
    vec3 previous = texture(u_texture, v_uv).rgb;
    fragColor = vec4(mix(u_background, previous, u_fade), 1.0);
}`;

export function createTrailTarget(gl: WebGL2RenderingContext): TrailTarget {
    const compile = (type: number, source: string) => {
        const shader = gl.createShader(type);

        if (shader === null) {
            throw new Error("Can't create WebGL shader");
        }

        gl.shaderSource(shader, source);
        gl.compileShader(shader);

        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            throw new Error(gl.getShaderInfoLog(shader) ?? 'shader error');
        }

        return shader;
    };
    const program = gl.createProgram();

    if (program === null) {
        throw new Error("Can't create WebGL program");
    }

    const vertex = compile(gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);

    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) ?? 'link error');
    }

    const buffer = gl.createBuffer();
    const vao = gl.createVertexArray();

    if (buffer === null || vao === null) {
        throw new Error("Can't create WebGL quad");
    }

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'a_position');

    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    const makeTarget = () => {
        const texture = gl.createTexture();
        const framebuffer = gl.createFramebuffer();

        if (texture === null || framebuffer === null) {
            throw new Error("Can't create WebGL target");
        }

        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        return { texture, framebuffer };
    };
    let read = makeTarget();
    let write = makeTarget();

    const textureLocation = gl.getUniformLocation(program, 'u_texture');
    const backgroundLocation = gl.getUniformLocation(program, 'u_background');
    const fadeLocation = gl.getUniformLocation(program, 'u_fade');
    let width = 0;
    let height = 0;
    let firstFrame = true;
    let disposed = false;

    const drawQuad = (
        texture: WebGLTexture,
        fade: number,
        background: [number, number, number],
    ) => {
        gl.useProgram(program);
        gl.disable(gl.BLEND);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(textureLocation, 0);
        gl.uniform3f(backgroundLocation, background[0], background[1], background[2]);
        gl.uniform1f(fadeLocation, fade);
        gl.bindVertexArray(vao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.bindVertexArray(null);
    };

    return {
        resize(pixelWidth, pixelHeight) {
            if (pixelWidth === width && pixelHeight === height) {
                return;
            }

            width = pixelWidth;
            height = pixelHeight;
            firstFrame = true;

            for (const target of [read, write]) {
                gl.bindTexture(gl.TEXTURE_2D, target.texture);
                gl.texImage2D(
                    gl.TEXTURE_2D,
                    0,
                    gl.RGBA8,
                    width,
                    height,
                    0,
                    gl.RGBA,
                    gl.UNSIGNED_BYTE,
                    null,
                );
                gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
                gl.framebufferTexture2D(
                    gl.FRAMEBUFFER,
                    gl.COLOR_ATTACHMENT0,
                    gl.TEXTURE_2D,
                    target.texture,
                    0,
                );
            }

            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.bindTexture(gl.TEXTURE_2D, null);
        },
        begin(fade, background) {
            if (width === 0 || height === 0 || disposed) {
                return;
            }

            gl.bindFramebuffer(gl.FRAMEBUFFER, write.framebuffer);

            gl.viewport(0, 0, width, height);
            drawQuad(read.texture, firstFrame ? 0 : Math.max(0, Math.min(1, fade)), [
                background.r / 255,
                background.g / 255,
                background.b / 255,
            ]);
            firstFrame = false;
        },
        present() {
            if (width === 0 || height === 0 || disposed) {
                return;
            }

            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, width, height);
            drawQuad(write.texture, 1, [0, 0, 0]);
            const previous = read;

            read = write;
            write = previous;
        },
        dispose() {
            if (disposed) {
                return;
            }

            disposed = true;

            for (const target of [read, write]) {
                gl.deleteTexture(target.texture);
                gl.deleteFramebuffer(target.framebuffer);
            }

            gl.deleteBuffer(buffer);
            gl.deleteVertexArray(vao);
            gl.deleteProgram(program);
        },
    };
}
