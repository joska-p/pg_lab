import { useEffect, useRef, useState } from 'react';

import type { FieldStep, Particle, Rgb } from '../snapshots/lesson11';
import {
    NO_FORCE_FIELD,
    createParticle,
    hexToRgb,
    isDead,
    lifeFraction,
    paletteIndex,
    rgbToCss,
    sampleGradient,
    stepParticle,
    trailFade,
} from '../snapshots/lesson11';

const MAX_DT = 1 / 30;
const PARTICLE_COUNT = 260;
const BACKGROUND = '#0a0d16';
const STOPS: readonly Rgb[] = [
    { r: 235, g: 245, b: 255 },
    { r: 125, g: 205, b: 255 },
    { r: 130, g: 100, b: 235 },
];
const FORCES = { gravity: 0, drag: 0.75, wind: 0 } as const;
const FIELD = {
    ...NO_FORCE_FIELD,
    vortex: 920,
    flow: 220,
    radius: 180,
    scale: 0.012,
    speed: 1.3,
} as const;

interface TrailDemoController {
    togglePause: () => void;
    reset: () => void;
    redraw: () => void;
}

interface DemoHud {
    readonly fps: number;
    readonly frameMs: number;
    readonly fade: number;
    readonly pixelWidth: number;
    readonly pixelHeight: number;
    readonly dpr: number;
}

function createRadialSprite(color: Rgb, size = 48): HTMLCanvasElement {
    const canvas = document.createElement('canvas');

    canvas.width = size;
    canvas.height = size;

    const ctx = canvas.getContext('2d');

    if (ctx !== null) {
        const half = size * 0.5;
        const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);

        gradient.addColorStop(0, rgbToCss(color, 1));
        gradient.addColorStop(0.35, rgbToCss(color, 0.55));
        gradient.addColorStop(0.75, rgbToCss(color, 0.12));
        gradient.addColorStop(1, rgbToCss(color, 0));
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, size, size);
    }

    return canvas;
}

function createPalette(): HTMLCanvasElement[] {
    return Array.from({ length: 12 }, (_, i) => {
        const t = i / 11;

        return createRadialSprite(sampleGradient(STOPS, t));
    });
}

function pseudoRandom(seed: number): () => number {
    let state = seed >>> 0;

    return () => {
        state = (1664525 * state + 1013904223) >>> 0;

        return state / 4294967296;
    };
}

function spawnParticle(width: number, height: number, rand: () => number): Particle {
    const angle = rand() * Math.PI * 2;
    const speed = 35 + rand() * 115;
    const px = width * 0.5 + (rand() - 0.5) * 24;
    const py = height * 0.5 + (rand() - 0.5) * 24;

    return createParticle(
        px,
        py,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        1.3 + rand() * 1.3,
    );
}

export function TrailDemo() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const controllerRef = useRef<TrailDemoController | null>(null);
    const persistenceRef = useRef(0.55);
    const [persistence, setPersistence] = useState(0.55);
    const [isPaused, setIsPaused] = useState(
        () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    const [hud, setHud] = useState<DemoHud>({
        fps: 0,
        frameMs: 0,
        fade: 1,
        pixelWidth: 0,
        pixelHeight: 0,
        dpr: 1,
    });

    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext('2d');

        if (!canvas || !context) {
            return;
        }

        const palette = createPalette();
        const background = hexToRgb(BACKGROUND);
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        const rand = pseudoRandom(11);
        let width = 0;
        let height = 0;
        let dpr = 1;
        let time = 0;
        let particles: Particle[] = [];
        let frameId = 0;
        let lastTime = 0;
        let isDeadMotion = reduceMotion.matches;
        let statsSince = 0;
        let statsFrames = 0;

        const clearOpaque = () => {
            context.globalCompositeOperation = 'source-over';
            context.globalAlpha = 1;
            context.fillStyle = rgbToCss(background, 1);
            context.fillRect(0, 0, width, height);
        };

        const seedParticles = () => {
            particles = Array.from({ length: PARTICLE_COUNT }, () => {
                const particle = spawnParticle(width, height, rand);

                return { ...particle, age: rand() * particle.lifetime };
            });
        };

        const draw = (dt: number) => {
            if (width === 0 || height === 0) {
                return;
            }

            const fade = trailFade(dt, persistenceRef.current);

            context.globalCompositeOperation = 'source-over';
            context.globalAlpha = 1;
            context.fillStyle = rgbToCss(background, 1 - fade);
            context.fillRect(0, 0, width, height);
            context.globalCompositeOperation = 'lighter';

            for (const particle of particles) {
                const t = lifeFraction(particle);
                const alpha = Math.sin(t * Math.PI) * 0.62;
                const radius = 3.5 + (1 - t) * 4.5;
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

            if (rect.width === width && rect.height === height) {
                return;
            }

            width = rect.width;
            height = rect.height;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
            seedParticles();
            clearOpaque();
            draw(1 / 60);
            setHud((previous) => ({
                ...previous,
                pixelWidth: canvas.width,
                pixelHeight: canvas.height,
                dpr,
            }));
        };

        const tick = (now: number) => {
            frameId = 0;

            if (isDeadMotion) {
                return;
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;
            time += dt;

            const fieldStep: FieldStep = {
                field: FIELD,
                context: {
                    time,
                    pointer: null,
                    center: { x: width * 0.5, y: height * 0.5 },
                },
            };
            const nextParticles: Particle[] = [];

            for (const particle of particles) {
                const next = stepParticle(particle, dt, FORCES, fieldStep);
                const isOutside =
                    next.x < -40 || next.x > width + 40 || next.y < -40 || next.y > height + 40;

                nextParticles.push(
                    isDead(next) || isOutside ? spawnParticle(width, height, rand) : next,
                );
            }

            particles = nextParticles;
            draw(dt);

            if (statsSince === 0) {
                statsSince = now;
            }

            statsFrames += 1;

            const statsElapsed = now - statsSince;

            if (statsElapsed >= 250) {
                const fade = trailFade(dt, persistenceRef.current);

                setHud({
                    fps: (statsFrames * 1000) / statsElapsed,
                    frameMs: statsElapsed / statsFrames,
                    fade,
                    pixelWidth: canvas.width,
                    pixelHeight: canvas.height,
                    dpr,
                });
                statsSince = now;
                statsFrames = 0;
            }

            frameId = requestAnimationFrame(tick);
        };

        const startOrPause = (paused: boolean) => {
            isDeadMotion = paused;
            setIsPaused(paused);

            if (paused) {
                cancelAnimationFrame(frameId);
                frameId = 0;

                return;
            }

            lastTime = 0;
            statsSince = 0;
            statsFrames = 0;
            frameId = requestAnimationFrame(tick);
        };

        controllerRef.current = {
            togglePause: () => {
                startOrPause(!isDeadMotion);
            },
            reset: () => {
                seedParticles();
                clearOpaque();
                draw(1 / 60);
            },
            redraw: () => {
                draw(1 / 60);
            },
        };

        const handleMotionChange = (event: MediaQueryListEvent) => {
            startOrPause(event.matches);
        };

        const observer = new ResizeObserver(resize);

        reduceMotion.addEventListener('change', handleMotionChange);
        observer.observe(canvas);
        resize();

        if (!isDeadMotion) {
            frameId = requestAnimationFrame(tick);
        }

        return () => {
            controllerRef.current = null;
            cancelAnimationFrame(frameId);
            observer.disconnect();
            reduceMotion.removeEventListener('change', handleMotionChange);
        };
    }, []);

    const handlePersistence = (value: number) => {
        persistenceRef.current = value;
        setPersistence(value);
        controllerRef.current?.redraw();
    };

    return (
        <figure className="demo">
            <div className="demo-stage">
                <canvas
                    ref={canvasRef}
                    className="demo-canvas"
                    aria-label="Particules lumineuses en tourbillon laissant des traînées dont la persistance est réglable."
                />
            </div>
            <div className="demo-hud">
                <label className="demo-range">
                    Persistance
                    <input
                        type="range"
                        min={0}
                        max={1.5}
                        step={0.05}
                        value={persistence}
                        onChange={(event) => handlePersistence(Number(event.target.value))}
                    />
                    <output>{persistence.toFixed(2)} s</output>
                </label>
                <span>
                    fondu <output>{hud.fade.toFixed(3)}</output>
                </span>
                <span>
                    fps <output>{hud.fps.toFixed(0)}</output>
                </span>
                <span>
                    frame <output>{hud.frameMs.toFixed(1)} ms</output>
                </span>
                <span>
                    canvas{' '}
                    <output>
                        {hud.pixelWidth}×{hud.pixelHeight}
                    </output>{' '}
                    px (dpr {hud.dpr.toFixed(1)})
                </span>
                <span className="demo-actions">
                    <button type="button" onClick={() => controllerRef.current?.reset()}>
                        Effacer
                    </button>
                    <button type="button" onClick={() => controllerRef.current?.togglePause()}>
                        {isPaused ? 'Reprendre' : 'Pause'}
                    </button>
                </span>
            </div>
            <figcaption>
                Chaque frame, le fond n'est pas effacé opaque : il est mélangé avec un alpha de{' '}
                <code>1 − fade</code> où <code>fade = exp(−dt / τ)</code>. À τ = 0 s, le fond est
                opaque et les traînées disparaissent ; plus τ grandit, plus l'image précédente
                persiste. Baisse τ sous 0,2 s puis monte vers 1,2 s pour voir la mémoire de l'écran.
            </figcaption>
        </figure>
    );
}
