import { useEffect, useRef, useState } from 'react';

import type { Particle } from '../snapshots/lesson02';
import { createParticle, lifeFraction, stepParticles } from '../snapshots/lesson02';

const DEFAULT_RATE = 120;
const COLOR = '#bd5428';
const MAX_DT = 1 / 30;

interface EmitterDemoController {
    togglePause: () => void;
    reset: () => void;
}

function spawn(width: number, height: number): Particle {
    return createParticle(
        width * 0.5 + (Math.random() - 0.5) * 12,
        height * 0.8,
        (Math.random() - 0.5) * 320,
        -260 - Math.random() * 180,
        1.1 + Math.random() * 0.9,
    );
}

export function EmitterDemo() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const controllerRef = useRef<EmitterDemoController | null>(null);
    const rateRef = useRef(DEFAULT_RATE);
    const aliveOutputRef = useRef<HTMLOutputElement | null>(null);
    const accumulatorOutputRef = useRef<HTMLOutputElement | null>(null);
    const [rate, setRate] = useState(DEFAULT_RATE);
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
        let isDeadMotion = reduceMotion.matches;

        const syncStats = () => {
            if (aliveOutputRef.current) {
                aliveOutputRef.current.textContent = String(particles.length);
            }

            if (accumulatorOutputRef.current) {
                accumulatorOutputRef.current.textContent = emitAccumulator.toFixed(2);
            }
        };

        const draw = () => {
            context.clearRect(0, 0, width, height);
            context.fillStyle = COLOR;

            for (const particle of particles) {
                const alpha = 1 - lifeFraction(particle);
                const radius = 2 + 4 * alpha;

                context.globalAlpha = alpha;
                context.beginPath();
                context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
                context.fill();
            }

            context.globalAlpha = 1;
        };

        const seedStill = () => {
            particles = [];

            for (let index = 0; index < 80; index += 1) {
                particles.push(spawn(width, height));
            }

            for (let step = 0; step < 24; step += 1) {
                particles = stepParticles(particles, 1 / 60);
            }
        };

        const resize = () => {
            const rect = canvas.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);

            width = Math.max(1, rect.width);
            height = Math.max(1, rect.height);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);

            if (isDeadMotion && particles.length === 0) {
                seedStill();
            }

            if (isDeadMotion) {
                draw();
                syncStats();
            }
        };

        const tick = (now: number) => {
            frameId = 0;

            if (isDeadMotion) {
                return;
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            emitAccumulator += rateRef.current * dt;

            while (emitAccumulator >= 1) {
                particles.push(spawn(width, height));
                emitAccumulator -= 1;
            }

            particles = stepParticles(particles, dt);
            draw();
            syncStats();
            frameId = requestAnimationFrame(tick);
        };

        const setPaused = (nextPaused: boolean) => {
            if (isDeadMotion === nextPaused) {
                return;
            }

            isDeadMotion = nextPaused;

            if (nextPaused) {
                if (frameId !== 0) {
                    cancelAnimationFrame(frameId);
                    frameId = 0;
                }
            } else {
                lastTime = 0;
                frameId = requestAnimationFrame(tick);
            }

            setIsPaused(nextPaused);
        };

        controllerRef.current = {
            togglePause: () => setPaused(!isDeadMotion),
            reset: () => {
                particles = [];
                emitAccumulator = 0;
                lastTime = 0;
                draw();
                syncStats();
            },
        };

        const handleMotionChange = (event: MediaQueryListEvent) => {
            setPaused(event.matches);
        };

        reduceMotion.addEventListener('change', handleMotionChange);

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        resize();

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

    const handleRateChange = (nextRate: number) => {
        rateRef.current = nextRate;
        setRate(nextRate);
    };

    return (
        <figure className="demo">
            <div className="demo-stage">
                <canvas
                    ref={canvasRef}
                    className="demo-canvas"
                    aria-label="Une fontaine continue de particules orange émises depuis le bas du cadre, qui montent, retombent et pâlissent avant de disparaître."
                />
            </div>
            <div className="demo-hud">
                <label className="demo-range">
                    débit
                    <input
                        type="range"
                        min="1"
                        max="240"
                        step="1"
                        value={rate}
                        onChange={(event) => handleRateChange(Number(event.target.value))}
                    />
                    <output>{rate} /s</output>
                </label>
                <span>
                    vivantes <output ref={aliveOutputRef}>0</output>
                </span>
                <span>
                    accumulateur <output ref={accumulatorOutputRef}>0.00</output>
                </span>
                <span className="demo-actions">
                    <button type="button" onClick={() => controllerRef.current?.reset()}>
                        Vider
                    </button>
                    <button type="button" onClick={() => controllerRef.current?.togglePause()}>
                        {isPaused ? 'Lire' : 'Pause'}
                    </button>
                </span>
            </div>
            <figcaption>
                Règle le débit (1 à 240 particules/s). L'accumulateur affiché est le reste de débit
                en attente de naissance ; « vivantes » montre la taille de la population.
            </figcaption>
        </figure>
    );
}
