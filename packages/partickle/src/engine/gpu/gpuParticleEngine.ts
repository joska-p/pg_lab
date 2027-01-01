import type { Rgb } from '../../core/color';
import { hexToRgb, sampleGradient } from '../../core/color';
import { spawnBurst } from '../../core/emitter';
import type { ForceField } from '../../core/forceField';
import type { Particle, ParticleLifecycle } from '../../core/particle';
import type { PresetDefinition, ResolvedParticleFields } from '../../core/preset';
import { resolveLifecycle, resolveParticleFields } from '../../core/preset';
import type { Point } from '../../core/types';
import { trailFade } from '../../render/trailFade';
import { createTrailTarget } from '../../render/webgl/trailTarget';
import type { ParticleEngine } from '../types';
import FRAGMENT_SHADER_SOURCE from './gpuRender.frag.glsl?raw';
import VERTEX_SHADER_SOURCE from './gpuRender.vert.glsl?raw';
import UPDATE_VERTEX_SHADER_SOURCE from './gpuUpdate.vert.glsl?raw';

const AGE_OFFSET = 4;
const LIFETIME_OFFSET = 5;
const SEED_OFFSET = 6;
const SPAWN_TIMER_OFFSET = 7;
const FLOATS_PER_PARTICLE = 8;
const STRIDE = FLOATS_PER_PARTICLE * 4;
const GRADIENT_STEPS = 64;
const MAX_FORCE_SOURCES = 8;
// Must match the FORCE_KIND_* constants in gpuUpdate.vert.glsl.
const FORCE_SOURCE_KIND = {
    vortex: 1,
    flow: 2,
    pointer: 3,
    noise: 4,
} as const satisfies Record<ForceField[number]['kind'], number>;
const UPDATE_FRAGMENT_SHADER_SOURCE = `#version 300 es
precision mediump float;
void main() {}`;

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

function packForceSources(field: ForceField): Float32Array {
    if (field.length > MAX_FORCE_SOURCES) {
        throw new Error(`At most ${MAX_FORCE_SOURCES} force sources are supported`);
    }

    const data = new Float32Array(MAX_FORCE_SOURCES * 4);

    for (const [index, source] of field.entries()) {
        const offset = index * 4;

        data[offset] = FORCE_SOURCE_KIND[source.kind];
        data[offset + 1] = source.strength;

        if (source.kind === 'flow' || source.kind === 'noise') {
            data[offset + 2] = source.scale;
            data[offset + 3] = source.speed;
        } else {
            data[offset + 2] = source.radius;
        }
    }

    return data;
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

function createInitialState(
    capacity: number,
    cycleDuration: number,
    lifecycle: ParticleLifecycle,
    preset: PresetDefinition,
    width: number,
    height: number,
    rand: () => number,
): Float32Array {
    const data = new Float32Array(capacity * FLOATS_PER_PARTICLE);

    if (lifecycle === 'persistent') {
        for (let i = 0; i < capacity; i += 1) {
            const offset = i * FLOATS_PER_PARTICLE;

            // meta.y = 0 marks the slot free until CPU emission or a burst claims it.
            data[offset + LIFETIME_OFFSET] = 0;
            data[offset + SEED_OFFSET] = rand() * 4096;
        }

        return data;
    }

    const originX = width * 0.5;
    const originY = height * preset.originY;
    const { emitter } = preset;

    for (let i = 0; i < capacity; i += 1) {
        const angle = emitter.angle + (rand() - 0.5) * emitter.spread;
        const speed = emitter.speed.min + (emitter.speed.max - emitter.speed.min) * rand();
        const lifetime =
            emitter.lifetime.min + (emitter.lifetime.max - emitter.lifetime.min) * rand();
        const offset = i * FLOATS_PER_PARTICLE;

        data[offset] = originX + (rand() - 0.5) * emitter.originSpreadX;
        data[offset + 1] = originY;
        data[offset + 2] = Math.cos(angle) * speed;
        data[offset + 3] = Math.sin(angle) * speed;
        data[offset + AGE_OFFSET] = (i / capacity) * cycleDuration - cycleDuration;
        data[offset + LIFETIME_OFFSET] = lifetime;
        data[offset + SEED_OFFSET] = rand() * 4096;
    }

    return data;
}

function requireStateValue(state: Float32Array, index: number): number {
    const value = state[index];

    if (value === undefined) {
        throw new Error('Particle state index out of bounds');
    }

    return value;
}

export function createGpuParticleEngine(
    canvas: HTMLCanvasElement,
    rand: () => number = Math.random,
): ParticleEngine {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });

    if (gl === null) {
        throw new Error("Can't load WebGL2 context");
    }

    const trailTarget = createTrailTarget(gl);

    const updateProgram = createProgram(
        gl,
        UPDATE_VERTEX_SHADER_SOURCE,
        UPDATE_FRAGMENT_SHADER_SOURCE,
        ['v_state', 'v_meta'],
    );
    const renderProgram = createProgram(gl, VERTEX_SHADER_SOURCE, FRAGMENT_SHADER_SOURCE);

    const updateStateLocation = gl.getAttribLocation(updateProgram, 'a_state');
    const updateMetaLocation = gl.getAttribLocation(updateProgram, 'a_meta');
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
        lifecycle: gl.getUniformLocation(updateProgram, 'u_lifecycle'),
        time: gl.getUniformLocation(updateProgram, 'u_time'),
        pointer: gl.getUniformLocation(updateProgram, 'u_pointer'),
        pointerActive: gl.getUniformLocation(updateProgram, 'u_pointerActive'),
        forceCount: gl.getUniformLocation(updateProgram, 'u_forceCount'),
        forceSources: gl.getUniformLocation(updateProgram, 'u_forceSources[0]'),
    };
    const renderStateLocation = gl.getAttribLocation(renderProgram, 'a_state');
    const renderMetaLocation = gl.getAttribLocation(renderProgram, 'a_meta');
    const renderCornerLocation = gl.getAttribLocation(renderProgram, 'a_corner');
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

    const updateVaoA = createStateVao(gl, stateBufferA, updateStateLocation, updateMetaLocation, 0);
    const updateVaoB = createStateVao(gl, stateBufferB, updateStateLocation, updateMetaLocation, 0);
    const renderVaoA = createStateVao(gl, stateBufferA, renderStateLocation, renderMetaLocation, 1);
    const renderVaoB = createStateVao(gl, stateBufferB, renderStateLocation, renderMetaLocation, 1);

    for (const vao of [renderVaoA, renderVaoB]) {
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
        gl.enableVertexAttribArray(renderCornerLocation);
        gl.vertexAttribPointer(renderCornerLocation, 2, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(renderCornerLocation, 0);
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
    let preset: PresetDefinition | null = null;
    let needsReset = false;
    let initialized = false;
    let disposed = false;
    let elapsed = 0;
    let lastDt = 0;
    let lastTrail = 0;
    let emitAccumulator = 0;
    let activeEstimate = 0;
    let stateScratch = new Float32Array(0);
    let readBuffer = stateBufferA;
    let writeBuffer = stateBufferB;
    let readUpdateVao = updateVaoA;
    let writeUpdateVao = updateVaoB;
    let readRenderVao = renderVaoA;
    let writeRenderVao = renderVaoB;

    const initializeState = (resolved: ResolvedParticleFields, activePreset: PresetDefinition) => {
        capacity = resolved.capacity;
        elapsed = 0;
        const cycleDuration = capacity / Math.max(resolved.emitRate, 0.001);
        const initial = createInitialState(
            capacity,
            cycleDuration,
            resolved.lifecycle,
            activePreset,
            width,
            height,
            rand,
        );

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
        stateScratch = new Float32Array(capacity * FLOATS_PER_PARTICLE);
        emitAccumulator = 0;
        activeEstimate = 0;
        initialized = true;
        needsReset = false;
    };

    const readbackState = (): Float32Array => {
        gl.bindBuffer(gl.ARRAY_BUFFER, readBuffer);
        gl.getBufferSubData(gl.ARRAY_BUFFER, 0, stateScratch);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);

        return stateScratch;
    };

    const findActiveSlots = (state: Float32Array): { activeCount: number; freeSlots: number[] } => {
        const freeSlots: number[] = [];
        let activeCount = 0;

        for (let slot = 0; slot < capacity; slot += 1) {
            const offset = slot * FLOATS_PER_PARTICLE;
            const age = requireStateValue(state, offset + AGE_OFFSET);
            const lifetime = requireStateValue(state, offset + LIFETIME_OFFSET);
            const alive = lifetime !== 0 && (lifetime < 0 || (age >= 0 && age < lifetime));

            if (alive) {
                activeCount += 1;
            } else {
                freeSlots.push(slot);
            }
        }

        return { activeCount, freeSlots };
    };

    const uploadParticles = (
        particles: readonly Particle[],
        freeSlots: readonly number[],
        state: Float32Array,
        lifecycle: ParticleLifecycle,
    ) => {
        const chunk = new Float32Array(FLOATS_PER_PARTICLE);

        gl.bindBuffer(gl.ARRAY_BUFFER, readBuffer);

        for (const [index, particle] of particles.entries()) {
            const slot = freeSlots[index];

            if (slot === undefined) {
                continue;
            }

            const offset = slot * FLOATS_PER_PARTICLE;

            chunk[0] = particle.x;
            chunk[1] = particle.y;
            chunk[2] = particle.vx;
            chunk[3] = particle.vy;
            chunk[AGE_OFFSET] = 0;
            chunk[LIFETIME_OFFSET] = lifecycle === 'persistent' ? -1 : particle.lifetime;
            chunk[SEED_OFFSET] = requireStateValue(state, offset + SEED_OFFSET);
            chunk[SPAWN_TIMER_OFFSET] = requireStateValue(state, offset + SPAWN_TIMER_OFFSET);
            gl.bufferSubData(gl.ARRAY_BUFFER, offset * 4, chunk);
        }

        gl.bindBuffer(gl.ARRAY_BUFFER, null);
    };

    const injectParticles = (
        origin: Point,
        count: number,
        resolved: ResolvedParticleFields,
        emitter: PresetDefinition['emitter'],
    ) => {
        const state = readbackState();
        const { activeCount, freeSlots } = findActiveSlots(state);
        const room = Math.max(0, Math.min(resolved.capacity - activeCount, freeSlots.length));

        if (room <= 0) {
            return;
        }

        const particles = spawnBurst(origin, emitter, Math.min(count, room), rand);

        uploadParticles(particles, freeSlots, state, resolved.lifecycle);
    };

    return {
        resize(cssWidth, cssHeight, dpr) {
            width = cssWidth;
            height = cssHeight;
            canvas.width = Math.round(cssWidth * dpr);
            canvas.height = Math.round(cssHeight * dpr);
            gl.viewport(0, 0, canvas.width, canvas.height);
        },
        setPreset(nextPreset) {
            preset = nextPreset;
            needsReset = true;
            initialized = false;
            elapsed = 0;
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
        advance(dt, viewport, overrides) {
            if (disposed || preset === null) {
                return elapsed;
            }

            const resolved = resolveParticleFields(preset, overrides);

            if (needsReset || !initialized) {
                initializeState(resolved, preset);
            }

            const { emitRate, forces, field } = resolved;

            lastDt = dt;
            lastTrail = resolved.trail;
            const averageLifetime = (preset.emitter.lifetime.min + preset.emitter.lifetime.max) / 2;

            activeEstimate = Math.round(emitRate * averageLifetime);

            const pointer = overrides?.pointer ?? null;

            elapsed += dt;

            if (resolved.lifecycle === 'persistent' && emitRate > 0) {
                emitAccumulator += emitRate * dt;
                const due = Math.floor(emitAccumulator);

                emitAccumulator -= due;

                if (due > 0) {
                    injectParticles(
                        {
                            x: viewport.width * 0.5,
                            y: viewport.height * preset.originY,
                        },
                        due,
                        resolved,
                        preset.emitter,
                    );
                }
            }

            gl.useProgram(updateProgram);
            gl.uniform1f(updateUniforms.dt, dt);
            gl.uniform1f(updateUniforms.time, elapsed);
            gl.uniform2f(updateUniforms.pointer, pointer?.x ?? 0, pointer?.y ?? 0);
            gl.uniform1f(updateUniforms.pointerActive, pointer === null ? 0 : 1);
            gl.uniform1i(updateUniforms.forceCount, field.length);
            gl.uniform4fv(updateUniforms.forceSources, packForceSources(field));
            gl.uniform2f(updateUniforms.resolution, viewport.width, viewport.height);
            gl.uniform1f(updateUniforms.originY, preset.originY);
            gl.uniform1f(
                updateUniforms.cycle,
                resolved.lifecycle === 'timed' ? capacity / Math.max(emitRate, 0.001) : 0,
            );
            gl.uniform1i(updateUniforms.lifecycle, resolved.lifecycle === 'persistent' ? 1 : 0);
            gl.uniform1f(updateUniforms.gravity, forces.gravity);
            gl.uniform1f(updateUniforms.drag, forces.drag);
            gl.uniform1f(updateUniforms.wind, forces.wind);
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

            return elapsed;
        },
        burst(origin, count, overrides) {
            if (disposed || preset === null) {
                return;
            }

            const resolved = resolveParticleFields(preset, overrides);

            if (needsReset || !initialized) {
                initializeState(resolved, preset);
            }

            if (count <= 0) {
                return;
            }

            injectParticles(origin, count, resolved, preset.emitter);
        },
        draw() {
            if (disposed || preset === null || !initialized) {
                return;
            }

            const background = hexToRgb(preset.background);

            trailTarget.resize(canvas.width, canvas.height);
            trailTarget.begin(trailFade(lastDt, lastTrail), background);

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

            trailTarget.present();
        },
        dispose() {
            if (disposed) {
                return;
            }

            disposed = true;
            trailTarget.dispose();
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
        getStats() {
            if (!initialized) {
                return { particles: activeEstimate, capacity: null };
            }

            if (!disposed && preset !== null && resolveLifecycle(preset) === 'persistent') {
                const state = readbackState();

                return {
                    particles: findActiveSlots(state).activeCount,
                    capacity,
                };
            }

            return { particles: activeEstimate, capacity };
        },
    };
}
