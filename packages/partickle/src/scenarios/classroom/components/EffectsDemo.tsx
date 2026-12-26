import { useEffect, useRef, useState } from 'react';

import type { EffectPreset, EffectPresetId, Particle, Rgb } from '../snapshots/lesson06';
import {
    EFFECT_PRESETS,
    createParticle,
    lerp,
    lifeFraction,
    paletteIndex,
    randomInRange,
    rgbToCss,
    sampleGradient,
    spawnFromEmitter,
    stepParticles,
} from '../snapshots/lesson06';

const MAX_DT = 1 / 30;
const SPRITE_SIZE = 64;
const SPRITE_STEPS = 16;

type DistributionMode = 'polar' | 'box';

interface EffectsDemoController {
    togglePause: () => void;
    replay: () => void;
    switchPreset: (id: EffectPresetId) => void;
    setDistribution: (mode: DistributionMode) => void;
    setWind: (wind: number) => void;
}

const PRESET_ORDER: readonly EffectPresetId[] = ['fire', 'smoke', 'sparks'];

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

function spawnCartesianBox(
    originX: number,
    originY: number,
    preset: EffectPreset,
    rand: () => number,
): Particle {
    const { emitter } = preset;
    const halfSpread = Math.sin(emitter.spread * 0.5) * emitter.speed.max;
    const vx = (rand() - 0.5) * halfSpread * 2;
    const vy = -randomInRange(emitter.speed, rand());
    const x = originX + (rand() - 0.5) * emitter.originSpreadX;
    const lifetime = randomInRange(emitter.lifetime, rand());

    return createParticle(x, originY, vx, vy, lifetime);
}

function spawnParticle(
    width: number,
    height: number,
    preset: EffectPreset,
    mode: DistributionMode,
    rand: () => number,
): Particle {
    const originX = width * 0.5;
    const originY = height * (preset.id === 'sparks' ? 0.8 : 0.86);

    if (mode === 'box') {
        return spawnCartesianBox(originX, originY, preset, rand);
    }

    return spawnFromEmitter(originX, originY, preset.emitter, rand);
}

export function EffectsDemo() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const controllerRef = useRef<EffectsDemoController | null>(null);
    const [presetId, setPresetId] = useState<EffectPresetId>('fire');
    const [distribution, setDistribution] = useState<DistributionMode>('polar');
    const [wind, setWind] = useState<number>(EFFECT_PRESETS.fire.forces.wind);
    const [count, setCount] = useState(0);
    const [isPaused, setIsPaused] = useState(
        () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    );

    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext('2d');

        if (!canvas || !context) {
            return;
        }

        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        let currentPreset: EffectPreset = EFFECT_PRESETS.fire;
        let currentDistribution: DistributionMode = 'polar';
        let currentWind = currentPreset.forces.wind;
        let palette = createSpritePalette(currentPreset.stops);

        let width = 0;
        let height = 0;
        let particles: Particle[] = [];
        let emitAccumulator = 0;
        let frameId = 0;
        let lastTime = 0;
        let rand = pseudoRandom(7);
        let isStopped = reduceMotion.matches;

        const disposePalette = () => {
            for (const sprite of palette) {
                sprite.close();
            }
        };

        const seedWarmup = () => {
            particles = [];
            emitAccumulator = 0;
            rand = pseudoRandom(7);

            const dt = 1 / 60;
            const forces = { ...currentPreset.forces, wind: currentWind };

            for (let i = 0; i < 90; i++) {
                emitAccumulator += currentPreset.emitRate * dt;

                while (emitAccumulator >= 1) {
                    particles.push(
                        spawnParticle(width, height, currentPreset, currentDistribution, rand),
                    );
                    emitAccumulator -= 1;
                }

                particles = stepParticles(particles, dt, forces);
            }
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
                seedWarmup();
            }
        };

        const draw = () => {
            context.globalCompositeOperation = 'source-over';
            context.globalAlpha = 1;
            context.fillStyle = currentPreset.background;
            context.fillRect(0, 0, width, height);

            context.globalCompositeOperation = currentPreset.blendMode;

            for (const particle of particles) {
                const t = lifeFraction(particle);
                const alpha = Math.sin(t * Math.PI) * currentPreset.peakAlpha;
                const radius = lerp(currentPreset.startRadius, currentPreset.endRadius, t);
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
            setCount(particles.length);
        };

        const tick = (now: number) => {
            if (width === 0 || height === 0) {
                resize();
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            if (!isStopped) {
                emitAccumulator += currentPreset.emitRate * dt;

                while (emitAccumulator >= 1) {
                    particles.push(
                        spawnParticle(width, height, currentPreset, currentDistribution, rand),
                    );
                    emitAccumulator -= 1;
                }

                particles = stepParticles(particles, dt, {
                    ...currentPreset.forces,
                    wind: currentWind,
                });
            }

            draw();

            if (!isStopped) {
                frameId = requestAnimationFrame(tick);
            }
        };

        controllerRef.current = {
            togglePause: () => {
                isStopped = !isStopped;
                setIsPaused(isStopped);

                if (isStopped) {
                    cancelAnimationFrame(frameId);
                    draw();
                } else {
                    lastTime = 0;
                    frameId = requestAnimationFrame(tick);
                }
            },
            replay: () => {
                seedWarmup();
                lastTime = 0;
                draw();
            },
            switchPreset: (id) => {
                disposePalette();
                currentPreset = EFFECT_PRESETS[id];
                currentWind = currentPreset.forces.wind;
                palette = createSpritePalette(currentPreset.stops);
                seedWarmup();
                lastTime = 0;
                draw();
            },
            setDistribution: (mode) => {
                currentDistribution = mode;
                seedWarmup();
                lastTime = 0;
                draw();
            },
            setWind: (nextWind) => {
                currentWind = nextWind;
                draw();
            },
        };

        const handleMotionChange = (event: MediaQueryListEvent) => {
            isStopped = event.matches;
            setIsPaused(isStopped);

            if (isStopped) {
                cancelAnimationFrame(frameId);
                draw();
            } else {
                lastTime = 0;
                frameId = requestAnimationFrame(tick);
            }
        };

        reduceMotion.addEventListener('change', handleMotionChange);

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        resize();
        draw();

        if (!isStopped) {
            frameId = requestAnimationFrame(tick);
        }

        return () => {
            controllerRef.current = null;
            reduceMotion.removeEventListener('change', handleMotionChange);
            cancelAnimationFrame(frameId);
            observer.disconnect();
            disposePalette();
        };
    }, []);

    const cyclePreset = () => {
        const index = PRESET_ORDER.indexOf(presetId);
        const next = PRESET_ORDER[(index + 1) % PRESET_ORDER.length] ?? 'fire';

        setPresetId(next);
        setWind(EFFECT_PRESETS[next].forces.wind);
        controllerRef.current?.switchPreset(next);
    };

    const toggleDistribution = () => {
        const next: DistributionMode = distribution === 'polar' ? 'box' : 'polar';

        setDistribution(next);
        controllerRef.current?.setDistribution(next);
    };

    const handleWindChange = (value: number) => {
        setWind(value);
        controllerRef.current?.setWind(value);
    };

    return (
        <figure className="demo">
            <div className="demo-stage">
                <canvas
                    ref={canvasRef}
                    className="demo-canvas"
                    aria-label="Même cœur de particules piloté par trois préréglages : feu, fumée et étincelles, avec vent réglable et comparaison cône polaire contre boîte cartésienne."
                />
            </div>
            <div className="demo-hud">
                <span>
                    particules : <output>{count}</output>
                </span>
                <label className="demo-range">
                    vent
                    <input
                        type="range"
                        min={-220}
                        max={220}
                        step={5}
                        value={wind}
                        onChange={(event) => handleWindChange(Number(event.target.value))}
                    />
                    <output>{wind}</output>
                </label>
                <span className="demo-actions">
                    <button type="button" onClick={cyclePreset}>
                        Effet : {EFFECT_PRESETS[presetId].label}
                    </button>
                    <button type="button" onClick={toggleDistribution}>
                        Jet : {distribution === 'polar' ? 'cône polaire' : 'boîte cartésienne'}
                    </button>
                    <button type="button" onClick={() => controllerRef.current?.replay()}>
                        Rejouer
                    </button>
                    <button type="button" onClick={() => controllerRef.current?.togglePause()}>
                        {isPaused ? 'Lire' : 'Pause'}
                    </button>
                </span>
            </div>
            <figcaption>
                Un seul moteur produit le feu (<code>lighter</code>, rayon qui rétrécit), la fumée (
                <code>source-over</code>, rayon qui grossit) et les étincelles (gravité positive,
                jet large). Sur les étincelles, bascule <strong>Jet</strong> pour voir la différence
                entre un cône polaire et une boîte cartésienne.
            </figcaption>
        </figure>
    );
}
