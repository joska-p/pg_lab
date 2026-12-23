import { useEffect, useRef, useState } from 'react';

import type { Particle } from '../snapshots/lesson03';
import { createParticle, stepParticle } from '../snapshots/lesson03';

const CYCLE_SECONDS = 2.4;
const SAMPLE_DT = 1 / 60;
const STATIC_AGE = 1.15;
const MAX_DT = 1 / 30;
const ORANGE = '#bd5428';
const GHOST = '#6a665d';

interface DragDemoController {
    togglePause: () => void;
    replay: () => void;
    paramsChanged: () => void;
}

interface Point {
    x: number;
    y: number;
}

export function DragDemo() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const controllerRef = useRef<DragDemoController | null>(null);
    const dragRef = useRef(1.2);
    const gravityRef = useRef(240);
    const [drag, setDrag] = useState(1.2);
    const [gravity, setGravity] = useState(240);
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
        let ghost: Particle | null = null;
        let dragged: Particle | null = null;
        let ghostTrail: Point[] = [];
        let draggedTrail: Point[] = [];
        let age = 0;
        let frameId = 0;
        let lastTime = 0;
        let isDeadMotion = reduceMotion.matches;

        const launch = () => {
            const originX = width * 0.28;
            const originY = height * 0.88;
            const vx = width * 0.14;
            const vy = -280;

            ghost = createParticle(originX, originY, vx, vy, CYCLE_SECONDS);
            dragged = createParticle(originX, originY, vx, vy, CYCLE_SECONDS);
            ghostTrail = [{ x: originX, y: originY }];
            draggedTrail = [{ x: originX, y: originY }];
            age = 0;
        };

        const advance = (dt: number) => {
            if (ghost === null || dragged === null) {
                launch();
            }

            if (ghost === null || dragged === null) {
                return;
            }

            ghost = stepParticle(ghost, dt, { gravity: gravityRef.current, drag: 0 });
            dragged = stepParticle(dragged, dt, {
                gravity: gravityRef.current,
                drag: dragRef.current,
            });
            age += dt;

            ghostTrail.push({ x: ghost.x, y: ghost.y });
            draggedTrail.push({ x: dragged.x, y: dragged.y });

            if (age >= CYCLE_SECONDS) {
                launch();
            }
        };

        const drawTrail = (
            trail: readonly Point[],
            color: string,
            alpha: number,
            lineWidth: number,
            dashed: boolean,
        ) => {
            const first = trail[0];

            if (trail.length < 2 || first === undefined) {
                return;
            }

            context.save();
            context.beginPath();
            context.moveTo(first.x, first.y);

            for (const point of trail.slice(1)) {
                context.lineTo(point.x, point.y);
            }

            context.globalAlpha = alpha;
            context.strokeStyle = color;
            context.lineWidth = lineWidth;
            context.lineCap = 'round';
            context.lineJoin = 'round';
            context.setLineDash(dashed ? [5, 5] : []);
            context.stroke();
            context.restore();
        };

        const drawParticle = (
            particle: Particle | null,
            color: string,
            alpha: number,
            radius: number,
        ) => {
            if (particle === null) {
                return;
            }

            context.save();
            context.globalAlpha = alpha;
            context.fillStyle = color;
            context.beginPath();
            context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
            context.fill();
            context.restore();
        };

        const draw = () => {
            context.clearRect(0, 0, width, height);

            drawTrail(ghostTrail, GHOST, 0.55, 2, true);
            drawTrail(draggedTrail, ORANGE, 0.9, 2.5, false);
            drawParticle(ghost, GHOST, 0.55, 4.5);
            drawParticle(dragged, ORANGE, 0.95, 5.5);
        };

        const seedStill = () => {
            launch();

            for (let step = 0; step < Math.round(STATIC_AGE / SAMPLE_DT); step += 1) {
                advance(SAMPLE_DT);
            }

            draw();
        };

        const resize = () => {
            const rect = canvas.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);

            width = Math.max(1, rect.width);
            height = Math.max(1, rect.height);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);

            if (isDeadMotion) {
                seedStill();
            } else {
                launch();
                draw();
            }
        };

        const tick = (now: number) => {
            frameId = 0;

            if (isDeadMotion) {
                return;
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            if (dt > 0) {
                advance(dt);
            }

            draw();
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

        const restart = () => {
            if (isDeadMotion) {
                seedStill();
            } else {
                launch();
                draw();
            }
        };

        controllerRef.current = {
            togglePause: () => setPaused(!isDeadMotion),
            replay: () => {
                lastTime = 0;
                restart();
            },
            paramsChanged: restart,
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

    const handleDragChange = (nextDrag: number) => {
        dragRef.current = nextDrag;
        setDrag(nextDrag);
        controllerRef.current?.paramsChanged();
    };

    const handleGravityChange = (nextGravity: number) => {
        gravityRef.current = nextGravity;
        setGravity(nextGravity);
        controllerRef.current?.paramsChanged();
    };

    const terminalVelocity = drag > 0 ? `${Math.round(gravity / drag)} px/s` : '∞';

    return (
        <figure className="demo">
            <div className="demo-stage">
                <canvas
                    ref={canvasRef}
                    className="demo-canvas"
                    aria-label="Deux particules lancées vers le haut depuis le bas du cadre : une trajectoire grise pointillée sans traînée et une trajectoire orange freinée par la traînée."
                />
            </div>
            <div className="demo-hud">
                <label className="demo-range">
                    traînée
                    <input
                        type="range"
                        min="0"
                        max="4"
                        step="0.1"
                        value={drag}
                        onChange={(event) => handleDragChange(Number(event.target.value))}
                    />
                    <output>{drag.toFixed(1)} /s</output>
                </label>
                <label className="demo-range">
                    gravité
                    <input
                        type="range"
                        min="100"
                        max="480"
                        step="10"
                        value={gravity}
                        onChange={(event) => handleGravityChange(Number(event.target.value))}
                    />
                    <output>{Math.round(gravity)} px/s²</output>
                </label>
                <span>
                    vitesse limite <output>{terminalVelocity}</output>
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
                <span className="demo-swatch demo-swatch--ghost" /> sans traînée —{' '}
                <span className="demo-swatch" /> avec traînée. La vitesse limite affichée est{' '}
                <code>gravity / drag</code>.
            </figcaption>
        </figure>
    );
}
