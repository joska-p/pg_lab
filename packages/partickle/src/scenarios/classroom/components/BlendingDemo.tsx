import { useEffect, useRef, useState } from 'react';

import type { Particle, ParticleForces, Rgb } from '../snapshots/lesson04';
import {
    createParticle,
    lifeFraction,
    rgbToCss,
    sampleGradient,
    stepParticles,
} from '../snapshots/lesson04';

const MAX_DT = 1 / 30;
const EMIT_RATE = 110;
const FLAME_FORCES: ParticleForces = { gravity: -110, drag: 1.8 };

const FLAT_EMBER: Rgb = { r: 189, g: 84, b: 40 };
const FIRE_STOPS: readonly Rgb[] = [
    { r: 255, g: 244, b: 190 },
    { r: 255, g: 138, b: 28 },
    { r: 189, g: 40, b: 16 },
];

interface BlendingDemoController {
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

function spawnEmber(width: number, height: number, rand: () => number): Particle {
    return createParticle(
        width * 0.5 + (rand() - 0.5) * 26,
        height * 0.86,
        (rand() - 0.5) * 85,
        -120 - rand() * 140,
        0.9 + rand() * 0.9,
    );
}

export function BlendingDemo() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const controllerRef = useRef<BlendingDemoController | null>(null);
    const useAdditiveRef = useRef(true);
    const useGradientRef = useRef(true);
    const [useAdditive, setUseAdditive] = useState(true);
    const [useGradient, setUseGradient] = useState(true);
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
            context.fillStyle = '#12100e';
            context.fillRect(0, 0, width, height);

            context.globalCompositeOperation = useAdditiveRef.current ? 'lighter' : 'source-over';

            for (const particle of particles) {
                const t = lifeFraction(particle);
                const alpha = (1 - t) * (useAdditiveRef.current ? 0.55 : 0.85);
                const radius = 3 + 7 * (1 - t);
                const color = useGradientRef.current ? sampleGradient(FIRE_STOPS, t) : FLAT_EMBER;

                context.fillStyle = rgbToCss(color, alpha);
                context.beginPath();
                context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
                context.fill();
            }

            context.globalCompositeOperation = 'source-over';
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

    const toggleAdditive = () => {
        const next = !useAdditive;

        useAdditiveRef.current = next;
        setUseAdditive(next);
        controllerRef.current?.redraw();
    };

    const toggleGradient = () => {
        const next = !useGradient;

        useGradientRef.current = next;
        setUseGradient(next);
        controllerRef.current?.redraw();
    };

    return (
        <figure className="demo">
            <div className="demo-stage">
                <canvas
                    ref={canvasRef}
                    className="demo-canvas"
                    aria-label="Flamme de particules sur fond sombre permettant de comparer le mélange normal et le mélange additif, avec ou sans dégradé de couleur."
                />
            </div>
            <div className="demo-hud">
                <span className="demo-actions">
                    <button type="button" onClick={toggleAdditive}>
                        Mélange : {useAdditive ? 'lighter (additif)' : 'source-over (normal)'}
                    </button>
                    <button type="button" onClick={toggleGradient}>
                        Couleur : {useGradient ? 'dégradé de vie' : 'orange uni'}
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
                Compare <code>source-over</code> et <code>lighter</code> : en additif, les
                particules qui se chevauchent additionnent leur lumière et font briller le cœur de
                la flamme.
            </figcaption>
        </figure>
    );
}
