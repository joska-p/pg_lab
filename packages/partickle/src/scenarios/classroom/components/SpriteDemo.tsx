import { useEffect, useRef, useState } from 'react';

import type { Particle, ParticleForces, Rgb } from '../snapshots/lesson05';
import {
    createParticle,
    lifeFraction,
    paletteIndex,
    rgbToCss,
    sampleGradient,
    stepParticles,
} from '../snapshots/lesson05';

const MAX_DT = 1 / 30;
const EMIT_RATE = 130;
const FLAME_FORCES: ParticleForces = { gravity: -115, drag: 1.8 };
const SPRITE_SIZE = 64;
const SPRITE_STEPS = 16;

const FIRE_STOPS: readonly Rgb[] = [
    { r: 255, g: 244, b: 190 },
    { r: 255, g: 138, b: 28 },
    { r: 189, g: 40, b: 16 },
];

type RenderMode = 'disc' | 'sprite-white' | 'sprite-palette';

interface SpriteDemoController {
    togglePause: () => void;
    replay: () => void;
    redraw: () => void;
}

function pseudoRandom(seed: number): () => number {
    let state = seed >>> 0;

    return () => {
        state = (1664525 * state + 1013904223) >>> 0;

        return state / 4294967296;
    };
}

function createRadialSprite(color: Rgb, size = SPRITE_SIZE): HTMLCanvasElement {
    const offscreen = document.createElement('canvas');

    offscreen.width = size;
    offscreen.height = size;

    const ctx = offscreen.getContext('2d');

    if (ctx === null) {
        return offscreen;
    }

    const half = size * 0.5;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);

    gradient.addColorStop(0, rgbToCss(color, 1));
    gradient.addColorStop(0.35, rgbToCss(color, 0.55));
    gradient.addColorStop(0.75, rgbToCss(color, 0.12));
    gradient.addColorStop(1, rgbToCss(color, 0));

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);

    return offscreen;
}

function createSpritePalette(stops: readonly Rgb[], steps: number): HTMLCanvasElement[] {
    return Array.from({ length: steps }, (_, i) => {
        const t = steps <= 1 ? 0 : i / (steps - 1);

        return createRadialSprite(sampleGradient(stops, t));
    });
}

function spawnEmber(width: number, height: number, rand: () => number): Particle {
    return createParticle(
        width * 0.5 + (rand() - 0.5) * 28,
        height * 0.86,
        (rand() - 0.5) * 85,
        -125 - rand() * 145,
        0.95 + rand() * 0.9,
    );
}

const MODE_LABELS: Record<RenderMode, string> = {
    disc: 'disques nets (arc)',
    'sprite-white': 'sprite blanc unique',
    'sprite-palette': 'palette pré-calculée (16 sprites)',
};

const MODE_ORDER: readonly RenderMode[] = ['disc', 'sprite-white', 'sprite-palette'];

export function SpriteDemo() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const controllerRef = useRef<SpriteDemoController | null>(null);
    const modeRef = useRef<RenderMode>('sprite-palette');
    const useEnvelopeRef = useRef(true);
    const [mode, setMode] = useState<RenderMode>('sprite-palette');
    const [useEnvelope, setUseEnvelope] = useState(true);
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

        const palette = createSpritePalette(FIRE_STOPS, SPRITE_STEPS);
        const whiteSprite = createRadialSprite({ r: 255, g: 240, b: 215 });

        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        let width = 0;
        let height = 0;
        let particles: Particle[] = [];
        let emitAccumulator = 0;
        let frameId = 0;
        let lastTime = 0;
        let rand = pseudoRandom(42);
        let isDeadMotion = reduceMotion.matches;

        const seedWarmup = () => {
            particles = [];
            emitAccumulator = 0;
            rand = pseudoRandom(42);

            const dt = 1 / 60;

            for (let i = 0; i < 90; i++) {
                emitAccumulator += EMIT_RATE * dt;

                while (emitAccumulator >= 1) {
                    particles.push(spawnEmber(width, height, rand));
                    emitAccumulator -= 1;
                }

                particles = stepParticles(particles, dt, FLAME_FORCES);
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
            context.fillStyle = '#12100e';
            context.fillRect(0, 0, width, height);

            context.globalCompositeOperation = 'lighter';

            const currentMode = modeRef.current;
            const envelopeEnabled = useEnvelopeRef.current;

            for (const particle of particles) {
                const t = lifeFraction(particle);
                const envelope = envelopeEnabled ? Math.sin(t * Math.PI) : 1 - t;
                const alpha = envelope * (currentMode === 'disc' ? 0.5 : 0.45);

                if (currentMode === 'disc') {
                    const radius = 3 + 7 * (1 - t);
                    const color = sampleGradient(FIRE_STOPS, t);

                    context.globalAlpha = 1;
                    context.fillStyle = rgbToCss(color, alpha);
                    context.beginPath();
                    context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
                    context.fill();
                    continue;
                }

                const radius = 10 + 18 * (0.4 + 0.6 * (1 - t));
                const sprite =
                    currentMode === 'sprite-white'
                        ? whiteSprite
                        : (palette[paletteIndex(t, palette.length)] ?? whiteSprite);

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

            if (!isDeadMotion) {
                emitAccumulator += EMIT_RATE * dt;

                while (emitAccumulator >= 1) {
                    particles.push(spawnEmber(width, height, rand));
                    emitAccumulator -= 1;
                }

                particles = stepParticles(particles, dt, FLAME_FORCES);
            }

            draw();

            if (!isDeadMotion) {
                frameId = requestAnimationFrame(tick);
            }
        };

        controllerRef.current = {
            togglePause: () => {
                isDeadMotion = !isDeadMotion;
                setIsPaused(isDeadMotion);

                if (isDeadMotion) {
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
            redraw: () => {
                draw();
            },
        };

        const handleMotionChange = (event: MediaQueryListEvent) => {
            isDeadMotion = event.matches;
            setIsPaused(isDeadMotion);

            if (isDeadMotion) {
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

        if (!isDeadMotion) {
            frameId = requestAnimationFrame(tick);
        }

        return () => {
            controllerRef.current = null;
            reduceMotion.removeEventListener('change', handleMotionChange);
            cancelAnimationFrame(frameId);
            observer.disconnect();
        };
    }, []);

    const cycleMode = () => {
        const index = MODE_ORDER.indexOf(mode);
        const next = MODE_ORDER[(index + 1) % MODE_ORDER.length] ?? 'sprite-palette';

        modeRef.current = next;
        setMode(next);
        controllerRef.current?.redraw();
    };

    const toggleEnvelope = () => {
        const next = !useEnvelope;

        useEnvelopeRef.current = next;
        setUseEnvelope(next);
        controllerRef.current?.redraw();
    };

    return (
        <figure className="demo">
            <div className="demo-stage">
                <canvas
                    ref={canvasRef}
                    className="demo-canvas"
                    aria-label="Comparaison visuelle entre disques nets, sprite radial blanc unique et palette de sprites pré-calculés hors écran."
                />
            </div>
            <div className="demo-hud">
                <span>
                    particules : <output>{count}</output>
                </span>
                <span className="demo-actions">
                    <button type="button" onClick={cycleMode}>
                        Rendu : {MODE_LABELS[mode]}
                    </button>
                    <button type="button" onClick={toggleEnvelope}>
                        Opacité : {useEnvelope ? 'sin(t·π)' : '1 - t'}
                    </button>
                </span>
                <span className="demo-actions">
                    <button type="button" onClick={() => controllerRef.current?.replay()}>
                        Rejouer
                    </button>
                    <button type="button" onClick={() => controllerRef.current?.togglePause()}>
                        {isPaused ? 'Lire' : 'Pause'}
                    </button>
                </span>
            </div>
            <figcaption>
                Compare les disques <code>arc()</code> de la leçon 04 avec un sprite radial blanc et
                une palette de 16 sprites pré-calculés hors écran. Observe aussi l'apparition à la
                base quand tu passes de <code>1 - t</code> à <code>sin(t·π)</code>.
            </figcaption>
        </figure>
    );
}
