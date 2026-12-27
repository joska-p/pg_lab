import type { Rgb } from '../core/color';
import { hexToRgb, lerp, sampleGradient } from '../core/color';
import { lifeFraction } from '../core/particle';
import type { PresetDefinition } from '../core/preset';
import FRAGMENT_SHADER_SOURCE from './fragment.glsl?raw';
import type { ParticleRenderer } from './renderer';
import { createTrailTarget, trailFade } from './trailTarget';
import VERTEX_SHADER_SOURCE from './vertex.glsl?raw';

const FLOATS_PER_PARTICLE = 8;
const BYTES_PER_PARTICLE = FLOATS_PER_PARTICLE * 4;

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

                    const t = lifeFraction(particle);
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
