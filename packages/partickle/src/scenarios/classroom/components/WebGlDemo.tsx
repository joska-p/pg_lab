import { useEffect, useEffectEvent, useRef, useState } from 'react';

import type {
    EffectPresetDefinition,
    EffectPresetId,
    Particle,
    ParticleRenderer,
    RendererKind,
    Rgb,
} from '../snapshots/lesson08';
import {
    EFFECT_PRESETS,
    hexToRgb,
    lerp,
    lifeFraction,
    paletteIndex,
    rgbToCss,
    sampleGradient,
    spawnFromEmitter,
    stepParticles,
} from '../snapshots/lesson08';

const MAX_DT = 1 / 30;
const SPRITE_SIZE = 64;
const SPRITE_STEPS = 16;
const FLOATS_PER_PARTICLE = 8;
const BYTES_PER_PARTICLE = FLOATS_PER_PARTICLE * 4;
const CANVAS_STYLE = { display: 'block', width: '100%', height: '100%' } as const;

const VERTEX_SHADER_SOURCE = `#version 300 es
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

function pseudoRandom(seed: number): () => number {
    let state = seed >>> 0;

    return () => {
        state = (1664525 * state + 1013904223) >>> 0;

        return state / 4294967296;
    };
}

function createRadialSprite(color: Rgb, size = SPRITE_SIZE): ImageBitmap {
    const offscreen = new OffscreenCanvas(size, size);
    const ctx = offscreen.getContext('2d');

    if (ctx === null) {
        throw new Error("Can't load offscreen 2d context");
    }

    const half = size * 0.5;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);

    gradient.addColorStop(0, rgbToCss(color, 1));
    gradient.addColorStop(0.35, rgbToCss(color, 0.55));
    gradient.addColorStop(0.75, rgbToCss(color, 0.12));
    gradient.addColorStop(1, rgbToCss(color, 0));

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);

    return offscreen.transferToImageBitmap();
}

function createSpritePalette(stops: readonly Rgb[], steps = SPRITE_STEPS): ImageBitmap[] {
    return Array.from({ length: steps }, (_, i) => {
        const t = steps <= 1 ? 0 : i / (steps - 1);

        return createRadialSprite(sampleGradient(stops, t));
    });
}

function createCanvas2DDemoRenderer(canvas: HTMLCanvasElement): ParticleRenderer {
    const context = canvas.getContext('2d');

    if (context === null) {
        throw new Error("Can't load 2d canvas context");
    }

    let width = 0;
    let height = 0;
    let palette: ImageBitmap[] = [];
    let preset: EffectPresetDefinition | null = null;

    const clearPalette = () => {
        for (const sprite of palette) {
            sprite.close();
        }

        palette = [];
    };

    return {
        resize(cssWidth, cssHeight, dpr) {
            width = cssWidth;
            height = cssHeight;
            canvas.width = Math.round(cssWidth * dpr);
            canvas.height = Math.round(cssHeight * dpr);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
        },
        setPreset(nextPreset) {
            clearPalette();
            preset = nextPreset;
            palette = createSpritePalette(nextPreset.stops);
        },
        draw(particles) {
            if (preset === null) {
                return;
            }

            context.globalCompositeOperation = 'source-over';
            context.globalAlpha = 1;
            context.fillStyle = preset.background;
            context.fillRect(0, 0, width, height);
            context.globalCompositeOperation = preset.blendMode;

            for (const particle of particles) {
                const t = lifeFraction(particle);
                const alpha = Math.sin(t * Math.PI) * preset.peakAlpha;
                const radius = lerp(preset.startRadius, preset.endRadius, t);
                const sprite = palette[paletteIndex(t, palette.length)];

                if (sprite === undefined) {
                    continue;
                }

                context.globalAlpha = alpha;
                context.drawImage(
                    sprite,
                    particle.x - radius,
                    particle.y - radius,
                    radius * 2,
                    radius * 2,
                );
            }

            context.globalAlpha = 1;
            context.globalCompositeOperation = 'source-over';
        },
        dispose() {
            clearPalette();
            preset = null;
        },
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

function createWebGLDemoRenderer(canvas: HTMLCanvasElement): ParticleRenderer {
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
    let preset: EffectPresetDefinition | null = null;
    let instanceData = new Float32Array(0);
    let disposed = false;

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
        },
        draw(particles) {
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

            for (let i = 0; i < count; i++) {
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

interface DemoStats {
    readonly fps: number;
    readonly particles: number;
    readonly drawCalls: number;
}

interface DemoRunnerProps {
    readonly mode: RendererKind;
    readonly preset: EffectPresetDefinition;
    readonly wind: number;
    readonly density: number;
    readonly onStats: (stats: DemoStats) => void;
}

function DemoRunner({ mode, preset, wind, density, onStats }: DemoRunnerProps) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const readConfig = useEffectEvent(() => ({ preset, wind, density }));
    const report = useEffectEvent(onStats);

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const renderer =
            mode === 'webgl' ? createWebGLDemoRenderer(canvas) : createCanvas2DDemoRenderer(canvas);
        const rand = pseudoRandom(7);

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
            renderer.resize(width, height, dpr);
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
                renderer.setPreset(config.preset);
                particles = [];
                emitAccumulator = 0;
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;
            emitAccumulator += config.preset.emitRate * config.density * dt;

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
            renderer.draw(particles);

            frames += 1;

            if (lastReport === 0) {
                lastReport = now;
            }

            if (now - lastReport >= 500) {
                const elapsed = (now - lastReport) / 1000;

                report({
                    fps: Math.round(frames / elapsed),
                    particles: particles.length,
                    drawCalls: mode === 'webgl' ? 1 : particles.length,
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
            renderer.dispose();
        };
    }, [mode]);

    return (
        <canvas
            ref={canvasRef}
            className="demo-canvas"
            style={CANVAS_STYLE}
            aria-label={
                mode === 'webgl'
                    ? 'Rendu WebGL2 des particules en un seul draw call.'
                    : 'Rendu Canvas 2D des particules, un drawImage par particule.'
            }
        />
    );
}

const PRESET_ORDER: readonly EffectPresetId[] = ['fire', 'smoke', 'sparks'];
const EMPTY_STATS: DemoStats = { fps: 0, particles: 0, drawCalls: 0 };

export function WebGlDemo() {
    const [mode, setMode] = useState<RendererKind>('webgl');
    const [presetId, setPresetId] = useState<EffectPresetId>('fire');
    const [wind, setWind] = useState(EFFECT_PRESETS.fire.forces.wind);
    const [density, setDensity] = useState(1);
    const [stats, setStats] = useState<DemoStats>(EMPTY_STATS);

    const preset = EFFECT_PRESETS[presetId];

    const cyclePreset = () => {
        const index = PRESET_ORDER.indexOf(presetId);
        const nextId = PRESET_ORDER[(index + 1) % PRESET_ORDER.length] ?? 'fire';
        const nextPreset = EFFECT_PRESETS[nextId];

        setPresetId(nextId);
        setWind(nextPreset.forces.wind);
        setStats(EMPTY_STATS);
    };

    const toggleMode = () => {
        setStats(EMPTY_STATS);
        setMode((current) => (current === 'webgl' ? 'canvas2d' : 'webgl'));
    };

    return (
        <figure className="demo">
            <div className="demo-stage">
                <DemoRunner
                    key={mode}
                    mode={mode}
                    preset={preset}
                    wind={wind}
                    density={density}
                    onStats={setStats}
                />
            </div>
            <div className="demo-hud">
                <span>
                    fps : <output>{stats.fps}</output>
                </span>
                <span>
                    particules : <output>{stats.particles}</output>
                </span>
                <span>
                    draw calls : <output>{stats.drawCalls}</output>
                </span>
                <label className="demo-range">
                    densité
                    <input
                        type="range"
                        min={1}
                        max={16}
                        step={1}
                        value={density}
                        onChange={(event) => setDensity(Number(event.target.value))}
                    />
                    <output>×{density}</output>
                </label>
                <span className="demo-actions">
                    <button type="button" onClick={cyclePreset}>
                        Effet : {preset.label}
                    </button>
                    <button type="button" onClick={toggleMode}>
                        Renderer : {mode === 'webgl' ? 'WebGL 2' : 'Canvas 2D'}
                    </button>
                </span>
            </div>
            <figcaption>
                Monte la <strong>densité</strong> pour dépasser le millier de particules. En{' '}
                <strong>Canvas 2D</strong>, chaque particule coûte un <code>drawImage</code> (et un
                changement de <code>globalAlpha</code>) : les draw calls grimpent avec la
                population. En <strong>WebGL 2</strong>, les particules sont un seul tampon
                d'instances et un seul <code>drawArraysInstanced</code> : les draw calls restent à
                1. La simulation reste sur le CPU en JavaScript ; si tu montes encore, c'est elle
                qui finira par limiter les fps.
            </figcaption>
        </figure>
    );
}
