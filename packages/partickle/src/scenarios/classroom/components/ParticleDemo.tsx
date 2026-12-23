import { useEffect, useRef, useState } from 'react';

import type { Particle } from '../snapshots/lesson01';
import { createParticle, isDead, lifeFraction, stepParticle } from '../snapshots/lesson01';

const LIFETIME = 1.6;
const STATIC_AGE = 0.55;
const MAX_DT = 1 / 30;

interface ParticleDemoController {
    togglePause: () => void;
    replay: () => void;
}

function spawn(width: number, height: number): Particle {
    return createParticle(width * 0.5, height * 0.78, (Math.random() - 0.5) * 220, -360, LIFETIME);
}

export function ParticleDemo() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const controllerRef = useRef<ParticleDemoController | null>(null);
    const ageOutputRef = useRef<HTMLOutputElement | null>(null);
    const speedOutputRef = useRef<HTMLOutputElement | null>(null);
    const alphaOutputRef = useRef<HTMLOutputElement | null>(null);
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
        let particle: Particle | null = null;
        let frameId = 0;
        let lastTime = 0;
        let isDeadMotion = reduceMotion.matches;

        const updateStats = (current: Particle, alpha: number) => {
            if (ageOutputRef.current) {
                ageOutputRef.current.textContent = `${current.age.toFixed(2)} s`;
            }

            if (speedOutputRef.current) {
                speedOutputRef.current.textContent = `${Math.round(Math.hypot(current.vx, current.vy))} px/s`;
            }

            if (alphaOutputRef.current) {
                alphaOutputRef.current.textContent = alpha.toFixed(2);
            }
        };

        const draw = (current: Particle) => {
            context.clearRect(0, 0, width, height);

            const life = lifeFraction(current);
            const alpha = 1 - life;
            const radius = 5 + 5 * alpha;

            context.fillStyle = '#bd5428';
            context.globalAlpha = alpha * 0.18;
            context.beginPath();
            context.arc(current.x, current.y, radius * 2.2, 0, Math.PI * 2);
            context.fill();

            context.globalAlpha = alpha;
            context.beginPath();
            context.arc(current.x, current.y, radius, 0, Math.PI * 2);
            context.fill();
            context.globalAlpha = 1;

            updateStats(current, alpha);
        };

        const resize = () => {
            const rect = canvas.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);

            width = Math.max(1, rect.width);
            height = Math.max(1, rect.height);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);

            if (particle === null) {
                particle = spawn(width, height);

                if (isDeadMotion) {
                    particle = stepParticle(particle, STATIC_AGE);
                }
            }

            if (isDeadMotion) {
                draw(particle);
            }
        };

        const tick = (now: number) => {
            frameId = 0;

            if (isDeadMotion) {
                return;
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            particle ??= spawn(width, height);

            particle = stepParticle(particle, dt);

            if (isDead(particle)) {
                particle = spawn(width, height);
            }

            draw(particle);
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
            replay: () => {
                particle = spawn(width, height);
                lastTime = 0;

                if (isDeadMotion && particle !== null) {
                    draw(particle);
                }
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

    return (
        <figure className="demo">
            <div className="demo-stage">
                <canvas
                    ref={canvasRef}
                    className="demo-canvas"
                    aria-label="Une particule orange lancée vers le haut : elle ralentit, retombe, devient plus pâle et disparaît à la fin de sa durée de vie."
                />
            </div>
            <div className="demo-hud">
                <span>
                    âge <output ref={ageOutputRef}>0.00 s</output>
                </span>
                <span>
                    vitesse <output ref={speedOutputRef}>360 px/s</output>
                </span>
                <span>
                    alpha <output ref={alphaOutputRef}>1.00</output>
                </span>
                <span className="demo-actions">
                    <button type="button" onClick={() => controllerRef.current?.replay()}>
                        Relancer
                    </button>
                    <button type="button" onClick={() => controllerRef.current?.togglePause()}>
                        {isPaused ? 'Lire' : 'Pause'}
                    </button>
                </span>
            </div>
            <figcaption>
                La particule monte, ralentit (la gravité réduit <code>vy</code>), puis retombe. Son
                alpha vaut <code>1 - age / lifetime</code> : rien n'est stocké, tout est dérivé.
            </figcaption>
        </figure>
    );
}
