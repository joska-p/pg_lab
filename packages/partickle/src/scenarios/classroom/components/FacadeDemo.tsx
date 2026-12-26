import { useEffect, useEffectEvent, useRef, useState } from 'react';

import type { EffectPreset, EffectPresetId, Particle, Rgb } from '../snapshots/lesson07';
import {
    EFFECT_PRESETS,
    lerp,
    lifeFraction,
    paletteIndex,
    rgbToCss,
    sampleGradient,
    spawnFromEmitter,
    stepParticles,
} from '../snapshots/lesson07';

const MAX_DT = 1 / 30;
const SPRITE_SIZE = 64;
const SPRITE_STEPS = 16;

type FacadeMode = 'naive' | 'facade';

interface Telemetry {
    readonly loopStarts: number;
    readonly paletteBuilds: number;
    readonly spritesClosed: number;
}

type TelemetryEvent =
    | { readonly kind: 'loop' }
    | { readonly kind: 'palette' }
    | { readonly kind: 'closed'; readonly count: number };

const EMPTY_TELEMETRY: Telemetry = { loopStarts: 0, paletteBuilds: 0, spritesClosed: 0 };
const PRESET_ORDER: readonly EffectPresetId[] = ['fire', 'smoke', 'sparks'];
const CANVAS_STYLE = { display: 'block', width: '100%', height: '100%' } as const;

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

interface LoopConfig {
    readonly preset: EffectPreset;
    readonly wind: number;
}

// Mirrors the target `runtime + renderer + hook` assembly in miniature. The only
// difference between the two demo modes is how often React recreates this loop.
function createDemoLoop(
    canvas: HTMLCanvasElement,
    readConfig: () => LoopConfig,
    report: (event: TelemetryEvent) => void,
): () => void {
    const context = canvas.getContext('2d');

    if (context === null) {
        return () => {};
    }

    let width = 0;
    let height = 0;
    let particles: Particle[] = [];
    let emitAccumulator = 0;
    let palette: ImageBitmap[] = [];
    let activePreset: EffectPreset = readConfig().preset;
    let frameId = 0;
    let lastTime = 0;
    let rand = pseudoRandom(7);

    const buildPalette = (preset: EffectPreset) => {
        if (palette.length > 0) {
            for (const sprite of palette) {
                sprite.close();
            }

            report({ kind: 'closed', count: palette.length });
        }

        palette = createSpritePalette(preset.stops);
        report({ kind: 'palette' });
    };

    const spawnPresetParticle = (preset: EffectPreset): Particle =>
        spawnFromEmitter(width * 0.5, height * preset.originY, preset.emitter, rand);

    const advance = (dt: number, preset: EffectPreset, wind: number) => {
        emitAccumulator += preset.emitRate * dt;

        while (emitAccumulator >= 1) {
            particles.push(spawnPresetParticle(preset));
            emitAccumulator -= 1;
        }

        particles = stepParticles(particles, dt, { ...preset.forces, wind });
    };

    const seed = () => {
        if (width === 0 || height === 0) {
            return;
        }

        const { preset, wind } = readConfig();
        const dt = 1 / 60;

        particles = [];
        emitAccumulator = 0;
        rand = pseudoRandom(7);

        for (let i = 0; i < 90; i++) {
            advance(dt, preset, wind);
        }
    };

    const draw = (preset: EffectPreset) => {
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
    };

    const resize = () => {
        const rect = canvas.getBoundingClientRect();

        if (rect.width === 0 || rect.height === 0) {
            return;
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        width = rect.width;
        height = rect.height;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        context.setTransform(dpr, 0, 0, dpr, 0, 0);

        if (particles.length === 0) {
            seed();
        }
    };

    const tick = (now: number) => {
        if (width === 0 || height === 0) {
            resize();
            lastTime = now;
        }

        const { preset, wind } = readConfig();

        if (preset !== activePreset) {
            activePreset = preset;
            buildPalette(preset);
            seed();
        }

        const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

        lastTime = now;
        advance(dt, preset, wind);
        draw(preset);
        frameId = requestAnimationFrame(tick);
    };

    buildPalette(activePreset);

    const observer = new ResizeObserver(resize);

    observer.observe(canvas);
    resize();
    frameId = requestAnimationFrame(tick);

    return () => {
        cancelAnimationFrame(frameId);
        observer.disconnect();

        if (palette.length > 0) {
            for (const sprite of palette) {
                sprite.close();
            }

            report({ kind: 'closed', count: palette.length });
        }

        palette = [];
    };
}

interface RunnerProps {
    readonly preset: EffectPreset;
    readonly wind: number;
    readonly onTelemetry: (event: TelemetryEvent) => void;
}

// Naive mode: every prop change is an effect dependency, so React tears down the
// canvas loop, the palette and the particle population on every wind tick.
function NaiveRunner({ preset, wind, onTelemetry }: RunnerProps) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const report = useEffectEvent(onTelemetry);

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        report({ kind: 'loop' });

        return createDemoLoop(canvas, () => ({ preset, wind }), report);
    }, [preset, wind]);

    return (
        <canvas
            ref={canvasRef}
            className="demo-canvas"
            style={CANVAS_STYLE}
            aria-label="Boucle naïve recréée à chaque changement de préréglage ou de vent."
        />
    );
}

// Facade mode: one loop for the canvas lifetime; configuration is read live via
// an Effect Event, and only a preset change swaps resources inside the loop.
function FacadeRunner({ preset, wind, onTelemetry }: RunnerProps) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const report = useEffectEvent(onTelemetry);
    const readConfig = useEffectEvent(() => ({ preset, wind }));

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        report({ kind: 'loop' });

        return createDemoLoop(canvas, () => readConfig(), report);
    }, []);

    return (
        <canvas
            ref={canvasRef}
            className="demo-canvas"
            style={CANVAS_STYLE}
            aria-label="Boucle unique conservée pendant que le vent et les préréglages changent."
        />
    );
}

export function FacadeDemo() {
    const [mode, setMode] = useState<FacadeMode>('facade');
    const [presetId, setPresetId] = useState<EffectPresetId>('fire');
    const [wind, setWind] = useState<number>(EFFECT_PRESETS.fire.forces.wind);
    const [telemetry, setTelemetry] = useState<Telemetry>(EMPTY_TELEMETRY);

    const handleTelemetry = (event: TelemetryEvent) => {
        setTelemetry((current) => {
            if (event.kind === 'loop') {
                return { ...current, loopStarts: current.loopStarts + 1 };
            }

            if (event.kind === 'palette') {
                return { ...current, paletteBuilds: current.paletteBuilds + 1 };
            }

            return { ...current, spritesClosed: current.spritesClosed + event.count };
        });
    };

    const cyclePreset = () => {
        const index = PRESET_ORDER.indexOf(presetId);
        const nextId = PRESET_ORDER[(index + 1) % PRESET_ORDER.length] ?? 'fire';
        const nextPreset = EFFECT_PRESETS[nextId];

        setPresetId(nextId);
        setWind(nextPreset.forces.wind);
    };

    const toggleMode = () => {
        setTelemetry(EMPTY_TELEMETRY);
        setMode((current) => (current === 'facade' ? 'naive' : 'facade'));
    };

    const preset = EFFECT_PRESETS[presetId];
    const runnerProps = { preset, wind, onTelemetry: handleTelemetry };

    return (
        <figure className="demo">
            <div className="demo-stage">
                {mode === 'facade' ? (
                    <FacadeRunner key="facade" {...runnerProps} />
                ) : (
                    <NaiveRunner key="naive" {...runnerProps} />
                )}
            </div>
            <div className="demo-hud">
                <span>
                    boucles : <output>{telemetry.loopStarts}</output>
                </span>
                <span>
                    palettes : <output>{telemetry.paletteBuilds}</output>
                </span>
                <span>
                    sprites libérés : <output>{telemetry.spritesClosed}</output>
                </span>
                <label className="demo-range">
                    vent
                    <input
                        type="range"
                        min={-220}
                        max={220}
                        step={5}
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
                        Mode : {mode === 'facade' ? 'façade (hook)' : 'naïf (deps)'}
                    </button>
                </span>
            </div>
            <figcaption>
                En <strong>mode naïf</strong>, chaque mouvement du curseur <strong>vent</strong>
                recrée la boucle, la palette et toute la population (les compteurs grimpent). En{' '}
                <strong>mode façade</strong>, le vent ne change aucun compteur ; seul{' '}
                <strong>Effet</strong> remplace la palette (16 sprites fermés puis recréés) sans
                redémarrer la boucle. En développement, <code>StrictMode</code> monte chaque effet
                deux fois au démarrage : c'est normal, et un cleanup correct libère les 16 premiers
                sprites.
            </figcaption>
        </figure>
    );
}
