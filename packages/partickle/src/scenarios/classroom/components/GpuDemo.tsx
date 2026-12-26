import { useEffect, useEffectEvent, useRef, useState } from 'react';

import type { EffectPresetDefinition, EffectPresetId, Particle, Rgb } from '../snapshots/lesson09';
import {
    EFFECT_PRESETS,
    hexToRgb,
    lerp,
    lifeFraction,
    sampleGradient,
    spawnFromEmitter,
    stepParticles,
} from '../snapshots/lesson09';

const MAX_DT = 1 / 30;
const CANVAS_STYLE = { display: 'block', width: '100%', height: '100%' } as const;
const GRADIENT_STEPS = 64;
const FLOATS_PER_PARTICLE = 8;
const BYTES_PER_PARTICLE = FLOATS_PER_PARTICLE * 4;
const STRIDE = BYTES_PER_PARTICLE;
const POOL_MARGIN = 1.15;

const GPU_UPDATE_VERTEX = `#version 300 es
precision highp float;

in vec4 a_state;
in vec4 a_meta;

uniform float u_dt;
uniform vec2 u_resolution;
uniform float u_originY;
uniform float u_cycle;
uniform float u_gravity;
uniform float u_drag;
uniform float u_wind;
uniform float u_angle;
uniform float u_spread;
uniform vec2 u_speed;
uniform vec2 u_lifetime;
uniform float u_originSpreadX;

out vec4 v_state;
out vec4 v_meta;

float hash(float n) {
    return fract(sin(n * 12.9898) * 43758.5453);
}

void spawn(inout vec4 state, inout vec4 meta, float seed) {
    float r0 = hash(seed + 1.0);
    float r1 = hash(seed + 17.0);
    float r2 = hash(seed + 41.0);
    float r3 = hash(seed + 73.0);
    float angle = u_angle + (r1 - 0.5) * u_spread;
    float speed = mix(u_speed.x, u_speed.y, r2);
    float lifetime = mix(u_lifetime.x, u_lifetime.y, r3);

    state = vec4(
        u_resolution.x * 0.5 + (r0 - 0.5) * u_originSpreadX,
        u_resolution.y * u_originY,
        cos(angle) * speed,
        sin(angle) * speed
    );
    meta = vec4(0.0, lifetime, seed, 0.0);
}

void main() {
    vec4 state = a_state;
    vec4 meta = a_meta;
    float age = meta.x + u_dt;
    float seed = meta.z;

    if (age >= u_cycle) {
        age -= u_cycle;
        seed = mod(seed + 1.0, 4096.0);
        spawn(state, meta, seed);
    }
    meta.x = age;

    if (age >= 0.0 && age < meta.y) {
        float damping = exp(-u_drag * u_dt);
        state.z = state.z * damping + u_wind * u_dt;
        state.w = state.w * damping + u_gravity * u_dt;
        state.x += state.z * u_dt;
        state.y += state.w * u_dt;
    }

    v_state = state;
    v_meta = meta;
}`;

const GPU_UPDATE_FRAGMENT = `#version 300 es
precision mediump float;

void main() {}`;

const GPU_RENDER_VERTEX = `#version 300 es
precision highp float;

in vec2 a_corner;
in vec4 a_state;
in vec4 a_meta;

uniform vec2 u_resolution;
uniform float u_startRadius;
uniform float u_endRadius;
uniform float u_peakAlpha;
uniform sampler2D u_gradient;

out vec2 v_corner;
out vec4 v_color;

void main() {
    float age = a_meta.x;
    float lifetime = a_meta.y;
    bool alive = age >= 0.0 && age < lifetime;
    float t = alive ? clamp(age / max(lifetime, 0.0001), 0.0, 1.0) : 1.0;
    float alpha = alive ? sin(t * 3.14159265) * u_peakAlpha : 0.0;
    float radius = alive ? mix(u_startRadius, u_endRadius, t) : 0.0;
    vec3 color = textureLod(u_gradient, vec2(t, 0.5), 0.0).rgb;

    vec2 center = vec2(
        a_state.x / u_resolution.x * 2.0 - 1.0,
        1.0 - a_state.y / u_resolution.y * 2.0
    );
    vec2 offset = a_corner * radius * vec2(2.0 / u_resolution.x, -2.0 / u_resolution.y);

    gl_Position = vec4(center + offset, 0.0, 1.0);
    v_corner = a_corner;
    v_color = vec4(color, alpha);
}`;

const GPU_RENDER_FRAGMENT = `#version 300 es
precision mediump float;

in vec2 v_corner;
in vec4 v_color;
out vec4 fragColor;

void main() {
    float falloff = 1.0 - smoothstep(0.0, 1.0, length(v_corner));
    falloff *= falloff;
    fragColor = vec4(v_color.rgb, v_color.a * falloff);
}`;

const CPU_VERTEX_SHADER = `#version 300 es
in vec2 a_corner;
in vec4 a_particle;
in vec4 a_color;
uniform vec2 u_resolution;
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

const CPU_FRAGMENT_SHADER = `#version 300 es
precision mediump float;
in vec2 v_corner;
in vec4 v_color;
out vec4 fragColor;

void main() {
    float falloff = 1.0 - smoothstep(0.0, 1.0, length(v_corner));
    falloff *= falloff;
    fragColor = vec4(v_color.rgb, v_color.a * falloff);
}`;

function pseudoRandom(seed: number): () => number {
    let state = seed >>> 0;

    return () => {
        state = (1664525 * state + 1013904223) >>> 0;

        return state / 4294967296;
    };
}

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

function createProgram(
    gl: WebGL2RenderingContext,
    vertexSource: string,
    fragmentSource: string,
    varyings?: readonly string[],
): WebGLProgram {
    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
    const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();

    if (program === null) {
        throw new Error("Can't create WebGL program");
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);

    if (varyings !== undefined) {
        gl.transformFeedbackVaryings(program, [...varyings], gl.INTERLEAVED_ATTRIBS);
    }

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

function requireBuffer(buffer: WebGLBuffer | null): WebGLBuffer {
    if (buffer === null) {
        throw new Error("Can't create WebGL buffer");
    }

    return buffer;
}

function requireVao(vao: WebGLVertexArrayObject | null): WebGLVertexArrayObject {
    if (vao === null) {
        throw new Error("Can't create WebGL vertex array");
    }

    return vao;
}

function createStateVao(
    gl: WebGL2RenderingContext,
    buffer: WebGLBuffer,
    stateLocation: number,
    metaLocation: number,
    divisor: number,
): WebGLVertexArrayObject {
    const vao = requireVao(gl.createVertexArray());

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(stateLocation);
    gl.vertexAttribPointer(stateLocation, 4, gl.FLOAT, false, STRIDE, 0);
    gl.vertexAttribDivisor(stateLocation, divisor);
    gl.enableVertexAttribArray(metaLocation);
    gl.vertexAttribPointer(metaLocation, 4, gl.FLOAT, false, STRIDE, 16);
    gl.vertexAttribDivisor(metaLocation, divisor);
    gl.bindVertexArray(null);

    return vao;
}

function createDemoState(
    capacity: number,
    cycleDuration: number,
    preset: EffectPresetDefinition,
    width: number,
    height: number,
    rand: () => number,
): Float32Array {
    const data = new Float32Array(capacity * FLOATS_PER_PARTICLE);
    const originX = width * 0.5;
    const originY = height * preset.originY;
    const { emitter } = preset;

    for (let i = 0; i < capacity; i += 1) {
        const angle = emitter.angle + (rand() - 0.5) * emitter.spread;
        const speed = lerp(emitter.speed.min, emitter.speed.max, rand());
        const lifetime = lerp(emitter.lifetime.min, emitter.lifetime.max, rand());
        const offset = i * FLOATS_PER_PARTICLE;

        data[offset] = originX + (rand() - 0.5) * emitter.originSpreadX;
        data[offset + 1] = originY;
        data[offset + 2] = Math.cos(angle) * speed;
        data[offset + 3] = Math.sin(angle) * speed;
        data[offset + 4] = (i / capacity) * cycleDuration - cycleDuration;
        data[offset + 5] = lifetime;
        data[offset + 6] = rand() * 4096;
    }

    return data;
}

function buildGradient(stops: readonly Rgb[]): Uint8Array {
    const data = new Uint8Array(GRADIENT_STEPS * 4);

    for (let i = 0; i < GRADIENT_STEPS; i += 1) {
        const t = i / (GRADIENT_STEPS - 1);
        const color = sampleGradient(stops, t);
        const offset = i * 4;

        data[offset] = color.r;
        data[offset + 1] = color.g;
        data[offset + 2] = color.b;
        data[offset + 3] = 255;
    }

    return data;
}

function poolCapacity(preset: EffectPresetDefinition): number {
    const rate = Math.max(preset.emitRate, 0.001);

    return Math.max(1, Math.ceil(rate * preset.emitter.lifetime.max * POOL_MARGIN));
}

function createDemoGpuEngine(canvas: HTMLCanvasElement, rand: () => number) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });

    if (gl === null) {
        throw new Error("Can't load WebGL2 context");
    }

    const updateProgram = createProgram(gl, GPU_UPDATE_VERTEX, GPU_UPDATE_FRAGMENT, [
        'v_state',
        'v_meta',
    ]);
    const renderProgram = createProgram(gl, GPU_RENDER_VERTEX, GPU_RENDER_FRAGMENT);

    const updateStateLoc = gl.getAttribLocation(updateProgram, 'a_state');
    const updateMetaLoc = gl.getAttribLocation(updateProgram, 'a_meta');
    const updateUniforms = {
        dt: gl.getUniformLocation(updateProgram, 'u_dt'),
        resolution: gl.getUniformLocation(updateProgram, 'u_resolution'),
        originY: gl.getUniformLocation(updateProgram, 'u_originY'),
        cycle: gl.getUniformLocation(updateProgram, 'u_cycle'),
        gravity: gl.getUniformLocation(updateProgram, 'u_gravity'),
        drag: gl.getUniformLocation(updateProgram, 'u_drag'),
        wind: gl.getUniformLocation(updateProgram, 'u_wind'),
        angle: gl.getUniformLocation(updateProgram, 'u_angle'),
        spread: gl.getUniformLocation(updateProgram, 'u_spread'),
        speed: gl.getUniformLocation(updateProgram, 'u_speed'),
        lifetime: gl.getUniformLocation(updateProgram, 'u_lifetime'),
        originSpreadX: gl.getUniformLocation(updateProgram, 'u_originSpreadX'),
    };
    const renderStateLoc = gl.getAttribLocation(renderProgram, 'a_state');
    const renderMetaLoc = gl.getAttribLocation(renderProgram, 'a_meta');
    const renderCornerLoc = gl.getAttribLocation(renderProgram, 'a_corner');
    const renderUniforms = {
        resolution: gl.getUniformLocation(renderProgram, 'u_resolution'),
        startRadius: gl.getUniformLocation(renderProgram, 'u_startRadius'),
        endRadius: gl.getUniformLocation(renderProgram, 'u_endRadius'),
        peakAlpha: gl.getUniformLocation(renderProgram, 'u_peakAlpha'),
        gradient: gl.getUniformLocation(renderProgram, 'u_gradient'),
    };

    const transformFeedback = gl.createTransformFeedback();
    const gradientTexture = gl.createTexture();
    const quadBuffer = requireBuffer(gl.createBuffer());
    const stateBufferA = requireBuffer(gl.createBuffer());
    const stateBufferB = requireBuffer(gl.createBuffer());

    if (transformFeedback === null || gradientTexture === null) {
        throw new Error("Can't create WebGL resources");
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    const updateVaoA = createStateVao(gl, stateBufferA, updateStateLoc, updateMetaLoc, 0);
    const updateVaoB = createStateVao(gl, stateBufferB, updateStateLoc, updateMetaLoc, 0);
    const renderVaoA = createStateVao(gl, stateBufferA, renderStateLoc, renderMetaLoc, 1);
    const renderVaoB = createStateVao(gl, stateBufferB, renderStateLoc, renderMetaLoc, 1);

    for (const vao of [renderVaoA, renderVaoB]) {
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
        gl.enableVertexAttribArray(renderCornerLoc);
        gl.vertexAttribPointer(renderCornerLoc, 2, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(renderCornerLoc, 0);
    }

    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, gradientTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);

    let width = 0;
    let height = 0;
    let capacity = 0;
    let cycleDuration = 1;
    let preset: EffectPresetDefinition | null = null;
    let needsReset = false;
    let initialized = false;
    let disposed = false;
    let readBuffer = stateBufferA;
    let writeBuffer = stateBufferB;
    let readUpdateVao = updateVaoA;
    let writeUpdateVao = updateVaoB;
    let readRenderVao = renderVaoA;
    let writeRenderVao = renderVaoB;

    const initializeState = () => {
        if (preset === null || width === 0 || height === 0) {
            return;
        }

        capacity = poolCapacity(preset);
        cycleDuration = capacity / Math.max(preset.emitRate, 0.001);
        const initial = createDemoState(capacity, cycleDuration, preset, width, height, rand);

        gl.bindBuffer(gl.ARRAY_BUFFER, stateBufferA);
        gl.bufferData(gl.ARRAY_BUFFER, initial, gl.DYNAMIC_COPY);
        gl.bindBuffer(gl.ARRAY_BUFFER, stateBufferB);
        gl.bufferData(gl.ARRAY_BUFFER, capacity * STRIDE, gl.DYNAMIC_COPY);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        readBuffer = stateBufferA;
        writeBuffer = stateBufferB;
        readUpdateVao = updateVaoA;
        writeUpdateVao = updateVaoB;
        readRenderVao = renderVaoA;
        writeRenderVao = renderVaoB;
        initialized = true;
        needsReset = false;
    };

    return {
        resize(cssWidth: number, cssHeight: number, dpr: number) {
            width = cssWidth;
            height = cssHeight;
            canvas.width = Math.round(cssWidth * dpr);
            canvas.height = Math.round(cssHeight * dpr);
            gl.viewport(0, 0, canvas.width, canvas.height);
        },
        setPreset(nextPreset: EffectPresetDefinition) {
            preset = nextPreset;
            needsReset = true;
            const pixels = buildGradient(nextPreset.stops);

            gl.bindTexture(gl.TEXTURE_2D, gradientTexture);
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA8,
                GRADIENT_STEPS,
                1,
                0,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                pixels,
            );
            gl.bindTexture(gl.TEXTURE_2D, null);
        },
        advance(dt: number, _preset: EffectPresetDefinition, wind?: number) {
            if (disposed || preset === null) {
                return;
            }

            if (needsReset || !initialized) {
                initializeState();
            }

            if (!initialized) {
                return;
            }

            gl.useProgram(updateProgram);
            gl.uniform1f(updateUniforms.dt, dt);
            gl.uniform2f(updateUniforms.resolution, width, height);
            gl.uniform1f(updateUniforms.originY, preset.originY);
            gl.uniform1f(updateUniforms.cycle, cycleDuration);
            gl.uniform1f(updateUniforms.gravity, preset.forces.gravity);
            gl.uniform1f(updateUniforms.drag, preset.forces.drag);
            gl.uniform1f(updateUniforms.wind, wind ?? preset.forces.wind);
            gl.uniform1f(updateUniforms.angle, preset.emitter.angle);
            gl.uniform1f(updateUniforms.spread, preset.emitter.spread);
            gl.uniform2f(updateUniforms.speed, preset.emitter.speed.min, preset.emitter.speed.max);
            gl.uniform2f(
                updateUniforms.lifetime,
                preset.emitter.lifetime.min,
                preset.emitter.lifetime.max,
            );
            gl.uniform1f(updateUniforms.originSpreadX, preset.emitter.originSpreadX);

            gl.bindBuffer(gl.ARRAY_BUFFER, null);
            gl.bindVertexArray(readUpdateVao);
            gl.enable(gl.RASTERIZER_DISCARD);
            gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, transformFeedback);
            gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, writeBuffer);
            gl.beginTransformFeedback(gl.POINTS);
            gl.drawArrays(gl.POINTS, 0, capacity);
            gl.endTransformFeedback();
            gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
            gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
            gl.disable(gl.RASTERIZER_DISCARD);
            gl.bindVertexArray(null);

            const previousBuffer = readBuffer;

            readBuffer = writeBuffer;
            writeBuffer = previousBuffer;
            const previousUpdate = readUpdateVao;

            readUpdateVao = writeUpdateVao;
            writeUpdateVao = previousUpdate;
            const previousRender = readRenderVao;

            readRenderVao = writeRenderVao;
            writeRenderVao = previousRender;
        },
        draw() {
            if (disposed || preset === null || !initialized) {
                return;
            }

            const background = hexToRgb(preset.background);

            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.clearColor(background.r / 255, background.g / 255, background.b / 255, 1);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.useProgram(renderProgram);
            gl.uniform2f(renderUniforms.resolution, width, height);
            gl.uniform1f(renderUniforms.startRadius, preset.startRadius);
            gl.uniform1f(renderUniforms.endRadius, preset.endRadius);
            gl.uniform1f(renderUniforms.peakAlpha, preset.peakAlpha);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, gradientTexture);
            gl.uniform1i(renderUniforms.gradient, 0);
            gl.enable(gl.BLEND);
            gl.blendFunc(
                gl.SRC_ALPHA,
                preset.blendMode === 'lighter' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA,
            );
            gl.bindVertexArray(readRenderVao);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, capacity);
            gl.bindVertexArray(null);
        },
        dispose() {
            if (disposed) {
                return;
            }

            disposed = true;
            gl.deleteTransformFeedback(transformFeedback);
            gl.deleteTexture(gradientTexture);
            gl.deleteBuffer(quadBuffer);
            gl.deleteBuffer(stateBufferA);
            gl.deleteBuffer(stateBufferB);
            gl.deleteVertexArray(updateVaoA);
            gl.deleteVertexArray(updateVaoB);
            gl.deleteVertexArray(renderVaoA);
            gl.deleteVertexArray(renderVaoB);
            gl.deleteProgram(updateProgram);
            gl.deleteProgram(renderProgram);
        },
    };
}

function createDemoCpuRenderer(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });

    if (gl === null) {
        throw new Error("Can't load WebGL2 context");
    }

    const program = createProgram(gl, CPU_VERTEX_SHADER, CPU_FRAGMENT_SHADER);
    const cornerLocation = gl.getAttribLocation(program, 'a_corner');
    const particleLocation = gl.getAttribLocation(program, 'a_particle');
    const colorLocation = gl.getAttribLocation(program, 'a_color');
    const resolutionLocation = gl.getUniformLocation(program, 'u_resolution');
    const vao = requireVao(gl.createVertexArray());
    const quadBuffer = requireBuffer(gl.createBuffer());
    const instanceBuffer = requireBuffer(gl.createBuffer());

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
    let preset: EffectPresetDefinition | null = null;
    let instanceData = new Float32Array(0);
    let disposed = false;

    return {
        resize(cssWidth: number, cssHeight: number, dpr: number) {
            width = cssWidth;
            height = cssHeight;
            canvas.width = Math.round(cssWidth * dpr);
            canvas.height = Math.round(cssHeight * dpr);
            gl.viewport(0, 0, canvas.width, canvas.height);
        },
        setPreset(nextPreset: EffectPresetDefinition) {
            preset = nextPreset;
        },
        draw(particles: readonly Particle[]) {
            if (preset === null || disposed) {
                return;
            }

            const background = hexToRgb(preset.background);

            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.clearColor(background.r / 255, background.g / 255, background.b / 255, 1);
            gl.clear(gl.COLOR_BUFFER_BIT);
            const count = particles.length;

            if (count === 0) {
                return;
            }

            const needed = count * FLOATS_PER_PARTICLE;

            if (instanceData.length < needed) {
                instanceData = new Float32Array(needed);
            }

            for (let i = 0; i < count; i += 1) {
                const particle = particles[i];

                if (particle === undefined) {
                    continue;
                }

                const t = lifeFraction(particle);
                const alpha = Math.sin(t * Math.PI) * preset.peakAlpha;
                const radius = lerp(preset.startRadius, preset.endRadius, t);
                const color = sampleGradient(preset.stops, t);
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
        },
        dispose() {
            if (disposed) {
                return;
            }

            disposed = true;
            gl.deleteBuffer(quadBuffer);
            gl.deleteBuffer(instanceBuffer);
            gl.deleteVertexArray(vao);
            gl.deleteProgram(program);
            preset = null;
        },
    };
}

type DemoMode = 'cpu' | 'gpu';

interface DemoStats {
    readonly fps: number;
    readonly population: number;
    readonly pool: number;
}

interface DemoRunnerProps {
    readonly mode: DemoMode;
    readonly preset: EffectPresetDefinition;
    readonly wind: number;
    readonly onStats: (stats: DemoStats) => void;
}

function DemoRunner({ mode, preset, wind, onStats }: DemoRunnerProps) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const readConfig = useEffectEvent(() => ({ preset, wind }));
    const report = useEffectEvent(onStats);

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const rand = pseudoRandom(7);
        const gpuEngine = mode === 'gpu' ? createDemoGpuEngine(canvas, rand) : null;
        const cpuRenderer = mode === 'cpu' ? createDemoCpuRenderer(canvas) : null;

        let width = 0;
        let height = 0;
        let particles: Particle[] = [];
        let emitAccumulator = 0;
        let activePreset: EffectPresetDefinition | null = null;
        let frameId = 0;
        let lastTime = 0;
        let frames = 0;
        let lastReport = 0;

        const resize = () => {
            const rect = canvas.getBoundingClientRect();

            if (rect.width === 0 || rect.height === 0) {
                return;
            }

            const dpr = Math.min(window.devicePixelRatio || 1, 2);

            width = rect.width;
            height = rect.height;
            gpuEngine?.resize(width, height, dpr);
            cpuRenderer?.resize(width, height, dpr);
        };

        const tick = (now: number) => {
            if (width === 0 || height === 0) {
                resize();
                lastTime = now;
                frameId = requestAnimationFrame(tick);

                return;
            }

            const config = readConfig();

            if (config.preset !== activePreset) {
                activePreset = config.preset;
                gpuEngine?.setPreset(config.preset);
                cpuRenderer?.setPreset(config.preset);
                particles = [];
                emitAccumulator = 0;
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            if (gpuEngine !== null) {
                gpuEngine.advance(dt, config.preset, config.wind);
                gpuEngine.draw();
            } else if (cpuRenderer !== null) {
                const rate = config.preset.emitRate;

                emitAccumulator += rate * dt;

                while (emitAccumulator >= 1) {
                    particles.push(
                        spawnFromEmitter(
                            width * 0.5,
                            height * config.preset.originY,
                            config.preset.emitter,
                            rand,
                        ),
                    );
                    emitAccumulator -= 1;
                }

                particles = stepParticles(particles, dt, {
                    ...config.preset.forces,
                    wind: config.wind,
                });
                cpuRenderer.draw(particles);
            }

            frames += 1;

            if (lastReport === 0) {
                lastReport = now;
            }

            if (now - lastReport >= 500) {
                const elapsed = (now - lastReport) / 1000;
                const { min, max } = config.preset.emitter.lifetime;
                const averageLifetime = (min + max) * 0.5;

                report({
                    fps: Math.round(frames / elapsed),
                    population:
                        mode === 'gpu'
                            ? Math.round(config.preset.emitRate * averageLifetime)
                            : particles.length,
                    pool: mode === 'gpu' ? poolCapacity(config.preset) : 0,
                });
                frames = 0;
                lastReport = now;
            }

            frameId = requestAnimationFrame(tick);
        };

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        resize();
        frameId = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(frameId);
            observer.disconnect();
            gpuEngine?.dispose();
            cpuRenderer?.dispose();
        };
    }, [mode]);

    return (
        <canvas
            ref={canvasRef}
            className="demo-canvas"
            style={CANVAS_STYLE}
            aria-label={
                mode === 'gpu'
                    ? 'Simulation et rendu des particules sur le GPU par transform feedback.'
                    : 'Simulation CPU des particules et rendu WebGL2 instancié.'
            }
        />
    );
}

const PRESET_ORDER: readonly EffectPresetId[] = ['inferno', 'fire'];
const EMPTY_STATS: DemoStats = { fps: 0, population: 0, pool: 0 };

export function GpuDemo() {
    const [mode, setMode] = useState<DemoMode>('gpu');
    const [presetId, setPresetId] = useState<EffectPresetId>('inferno');
    const [wind, setWind] = useState(EFFECT_PRESETS.inferno.forces.wind);
    const [stats, setStats] = useState<DemoStats>(EMPTY_STATS);
    const preset = EFFECT_PRESETS[presetId];

    const cyclePreset = () => {
        const index = PRESET_ORDER.indexOf(presetId);
        const nextId = PRESET_ORDER[(index + 1) % PRESET_ORDER.length] ?? 'inferno';
        const nextPreset = EFFECT_PRESETS[nextId];

        setPresetId(nextId);
        setWind(nextPreset.forces.wind);
        setStats(EMPTY_STATS);
    };

    const toggleMode = () => {
        setStats(EMPTY_STATS);
        setMode((current) => (current === 'gpu' ? 'cpu' : 'gpu'));
    };

    return (
        <figure className="demo">
            <div className="demo-stage">
                <DemoRunner key={mode} mode={mode} preset={preset} wind={wind} onStats={setStats} />
            </div>
            <div className="demo-hud">
                <span>
                    fps : <output>{stats.fps}</output>
                </span>
                <span>
                    population : <output>{stats.population}</output>
                </span>
                <span>
                    pool GPU : <output>{stats.pool === 0 ? '—' : stats.pool}</output>
                </span>
                <label className="demo-range">
                    vent
                    <input
                        type="range"
                        min={-300}
                        max={300}
                        step={1}
                        value={wind}
                        onChange={(event) => setWind(Number(event.target.value))}
                    />
                    <output>{wind}</output>
                </label>
                <span className="demo-actions">
                    <button type="button" onClick={cyclePreset}>
                        Effet : {preset.label}
                    </button>
                    <button type="button" onClick={toggleMode}>
                        Moteur : {mode === 'gpu' ? 'GPU' : 'CPU'}
                    </button>
                </span>
            </div>
            <figcaption>
                Le preset <strong>Brasier</strong> émet 48 000 particules par seconde (≈ 40 000
                vivantes en régime établi). En <strong>GPU</strong>, seuls des uniformes traversent
                chaque frame : la mise à jour est un <code>drawArrays</code> en transform feedback
                et le rendu un <code>drawArraysInstanced</code> ; la population et le pool restent
                sur la carte. En <strong>CPU</strong>, le même preset réintègre et téléverse des
                dizaines de milliers d'objets à chaque frame : regarde les fps chuter. Bascule avec{' '}
                <strong>Moteur</strong> et change d'effet ou de vent.
            </figcaption>
        </figure>
    );
}
