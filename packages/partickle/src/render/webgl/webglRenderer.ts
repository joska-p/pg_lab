import type { Rgb } from '../../core/color';
import { hexToRgb, lerp, sampleGradient } from '../../core/color';
import type { ParticleLifecycle } from '../../core/particle';
import { appearanceFraction } from '../../core/particle';
import type { PresetDefinition } from '../../core/preset';
import { resolveLifecycle } from '../../core/preset';
import { trailFade } from '../trailFade';
import type { ParticleRenderer } from '../types';
import { createTrailTarget } from './trailTarget';

const FLOATS_PER_PARTICLE = 8;
const BYTES_PER_PARTICLE = FLOATS_PER_PARTICLE * 4;

const VERTEX_SHADER_SOURCE = `#version 300 es
in vec2 a_corner;
in vec4 a_particle; // x, y, radius, unused
in vec4 a_color; // r, g, b, a in 0..1
uniform vec2 u_resolution; // CSS pixels
out vec2 v_corner;
out vec4 v_color;

void main() {
    vec2 center = vec2(
            a_particle.x / u_resolution.x * 2.0 - 1.0,
            1.0 - a_particle.y / u_resolution.y * 2.0
        );
    vec2 offset = a_corner * a_particle.z
            * vec2(2.0 / u_resolution.x, -2.0 / u_resolution.y);
    gl_Position = vec4(center + offset, 0.0, 1.0);
    v_corner = a_corner;
    v_color = a_color;
}`;

const FRAGMENT_SHADER_SOURCE = `#version 300 es
precision mediump float;
in vec2 v_corner;
in vec4 v_color;
out vec4 fragColor;

void main() {
    float falloff = 1.0 - smoothstep(0.0, 1.0, length(v_corner));
    falloff *= falloff;
    fragColor = vec4(v_color.rgb, v_color.a * falloff);
}`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
    const shader = gl.createShader(type);

    if (shader === null) {
        throw new Error("Can't create WebGL shader");
    }

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader) ?? 'unknown error';

        gl.deleteShader(shader);
        throw new Error(`Shader compile failed: ${log}`);
    }

    return shader;
}

function createShaderProgram(gl: WebGL2RenderingContext): WebGLProgram {
    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
    const program = gl.createProgram();

    if (program === null) {
        throw new Error("Can't create WebGL program");
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(program) ?? 'unknown error';

        gl.deleteProgram(program);
        throw new Error(`Program link failed: ${log}`);
    }

    return program;
}

export function createWebGLRenderer(canvas: HTMLCanvasElement): ParticleRenderer {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });

    if (gl === null) {
        throw new Error("Can't load WebGL2 context");
    }

    const program = createShaderProgram(gl);
    const cornerLocation = gl.getAttribLocation(program, 'a_corner');
    const particleLocation = gl.getAttribLocation(program, 'a_particle');
    const colorLocation = gl.getAttribLocation(program, 'a_color');
    const resolutionLocation = gl.getUniformLocation(program, 'u_resolution');
    const vao = gl.createVertexArray();

    if (vao === null) {
        throw new Error("Can't create WebGL vertex array");
    }

    const quadBuffer = gl.createBuffer();
    const instanceBuffer = gl.createBuffer();

    if (quadBuffer === null || instanceBuffer === null) {
        throw new Error("Can't create WebGL buffer");
    }

    gl.bindVertexArray(vao);

    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(cornerLocation);
    gl.vertexAttribPointer(cornerLocation, 2, gl.FLOAT, false, 0, 0);

    let capacity = 256;

    gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, capacity * BYTES_PER_PARTICLE, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(particleLocation);
    gl.vertexAttribPointer(particleLocation, 4, gl.FLOAT, false, BYTES_PER_PARTICLE, 0);
    gl.vertexAttribDivisor(particleLocation, 1);
    gl.enableVertexAttribArray(colorLocation);
    gl.vertexAttribPointer(colorLocation, 4, gl.FLOAT, false, BYTES_PER_PARTICLE, 16);
    gl.vertexAttribDivisor(colorLocation, 1);
    gl.bindVertexArray(null);

    let width = 0;
    let height = 0;
    let preset: PresetDefinition | null = null;
    let lifecycle: ParticleLifecycle = 'timed';
    let instanceData = new Float32Array(0);
    let disposed = false;

    const trailTarget = createTrailTarget(gl);

    return {
        resize(cssWidth, cssHeight, dpr) {
            width = cssWidth;
            height = cssHeight;
            canvas.width = Math.round(cssWidth * dpr);
            canvas.height = Math.round(cssHeight * dpr);
            gl.viewport(0, 0, canvas.width, canvas.height);
            trailTarget.resize(canvas.width, canvas.height);
        },
        setPreset(nextPreset) {
            preset = nextPreset;
            lifecycle = resolveLifecycle(nextPreset);
        },
        draw(particles, dt, trail) {
            if (preset === null || disposed) {
                return;
            }

            const background = hexToRgb(preset.background);

            trailTarget.resize(canvas.width, canvas.height);
            trailTarget.begin(trailFade(dt, trail), background);

            const count = particles.length;

            if (count > 0) {
                const needed = count * FLOATS_PER_PARTICLE;

                if (instanceData.length < needed) {
                    instanceData = new Float32Array(needed);
                }

                for (let i = 0; i < count; i++) {
                    const particle = particles[i];

                    if (particle === undefined) {
                        continue;
                    }

                    const t = appearanceFraction(particle, lifecycle);
                    const alpha = Math.sin(t * Math.PI) * preset.peakAlpha;
                    const radius = lerp(preset.startRadius, preset.endRadius, t);
                    const color: Rgb = sampleGradient(preset.stops, t);
                    const offset = i * FLOATS_PER_PARTICLE;

                    instanceData[offset] = particle.x;
                    instanceData[offset + 1] = particle.y;
                    instanceData[offset + 2] = radius;
                    instanceData[offset + 3] = 0;
                    instanceData[offset + 4] = color.r / 255;
                    instanceData[offset + 5] = color.g / 255;
                    instanceData[offset + 6] = color.b / 255;
                    instanceData[offset + 7] = alpha;
                }

                gl.useProgram(program);
                gl.bindVertexArray(vao);
                gl.uniform2f(resolutionLocation, width, height);
                gl.enable(gl.BLEND);
                gl.blendFunc(
                    gl.SRC_ALPHA,
                    preset.blendMode === 'lighter' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA,
                );
                gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);

                if (count > capacity) {
                    capacity = Math.max(count, capacity * 2);
                    gl.bufferData(gl.ARRAY_BUFFER, capacity * BYTES_PER_PARTICLE, gl.DYNAMIC_DRAW);
                }

                gl.bufferSubData(gl.ARRAY_BUFFER, 0, instanceData.subarray(0, needed));
                gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
                gl.bindVertexArray(null);
            }

            trailTarget.present();
        },
        dispose() {
            if (disposed) {
                return;
            }

            disposed = true;
            trailTarget.dispose();
            gl.deleteBuffer(quadBuffer);
            gl.deleteBuffer(instanceBuffer);
            gl.deleteVertexArray(vao);
            gl.deleteProgram(program);
            preset = null;
        },
    };
}
