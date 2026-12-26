import { useEffect, useRef, useState } from 'react';

import type { ForceField, ForceFieldContext, Particle } from '../snapshots/lesson10';
import {
    NO_FORCE_FIELD,
    createParticle,
    isDead,
    lifeFraction,
    sampleForceField,
    stepParticle,
} from '../snapshots/lesson10';

const MAX_DT = 1 / 30;
const PARTICLE_COUNT = 220;
const GRID_SPACING = 34;
const FIELD_RADIUS = 150;
const FORCES = { gravity: 0, drag: 0.8, wind: 0 } as const;

type PointerMode = 'off' | 'attract' | 'repel';

interface ForceFieldDemoController {
    togglePause: () => void;
    redraw: () => void;
}

function pseudoRandom(seed: number): () => number {
    let state = seed >>> 0;

    return () => {
        state = (1664525 * state + 1013904223) >>> 0;

        return state / 4294967296;
    };
}

function spawnParticle(width: number, height: number, rand: () => number): Particle {
    const margin = 24;

    return createParticle(
        margin + rand() * Math.max(1, width - margin * 2),
        margin + rand() * Math.max(1, height - margin * 2),
        (rand() - 0.5) * 80,
        (rand() - 0.5) * 80,
        1.6 + rand() * 2.4,
    );
}

function readPointerForce(mode: PointerMode): number {
    if (mode === 'attract') {
        return 950;
    }

    if (mode === 'repel') {
        return -950;
    }

    return 0;
}

function nextPointerMode(mode: PointerMode): PointerMode {
    if (mode === 'attract') {
        return 'repel';
    }

    if (mode === 'repel') {
        return 'off';
    }

    return 'attract';
}

function pointerModeLabel(mode: PointerMode): string {
    if (mode === 'attract') {
        return 'attire';
    }

    if (mode === 'repel') {
        return 'repousse';
    }

    return 'inactif';
}

export function ForceFieldDemo() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const controllerRef = useRef<ForceFieldDemoController | null>(null);
    const vortexRef = useRef(true);
    const flowRef = useRef(true);
    const pointerModeRef = useRef<PointerMode>('attract');
    const [showVortex, setShowVortex] = useState(true);
    const [showFlow, setShowFlow] = useState(true);
    const [pointerMode, setPointerMode] = useState<PointerMode>('attract');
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
        let time = 0;
        let particles: Particle[] = [];
        const rand = pseudoRandom(21);
        let pointer: { x: number; y: number } | null = null;
        let frameId = 0;
        let lastTime = 0;
        let isDeadMotion = reduceMotion.matches;

        const readField = (): ForceField => ({
            ...NO_FORCE_FIELD,
            vortex: vortexRef.current ? 560 : 0,
            flow: flowRef.current ? 440 : 0,
            pointer: readPointerForce(pointerModeRef.current),
            radius: FIELD_RADIUS,
            scale: 0.012,
            speed: 1.6,
        });

        const readContext = (): ForceFieldContext => ({
            time,
            pointer,
            center: { x: width * 0.5, y: height * 0.5 },
        });

        const drawArrows = (field: ForceField, fieldContext: ForceFieldContext) => {
            context.lineWidth = 1.4;
            context.lineCap = 'round';

            for (let y = GRID_SPACING * 0.5; y < height; y += GRID_SPACING) {
                for (let x = GRID_SPACING * 0.5; x < width; x += GRID_SPACING) {
                    const force = sampleForceField(field, x, y, fieldContext);
                    const magnitude = Math.hypot(force.x, force.y);

                    if (magnitude < 12) {
                        continue;
                    }

                    const length = Math.min(14, magnitude / 42);
                    const ux = (force.x / magnitude) * length * 0.5;
                    const uy = (force.y / magnitude) * length * 0.5;
                    const alpha = Math.min(0.62, 0.16 + magnitude / 1800);

                    context.strokeStyle = `rgba(108, 198, 186, ${alpha})`;
                    context.beginPath();
                    context.moveTo(x - ux, y - uy);
                    context.lineTo(x + ux, y + uy);
                    context.stroke();
                }
            }
        };

        const drawPointer = () => {
            if (pointer === null || pointerModeRef.current === 'off') {
                return;
            }

            const color =
                pointerModeRef.current === 'attract'
                    ? 'rgba(255, 170, 96, 0.35)'
                    : 'rgba(132, 184, 255, 0.35)';

            context.strokeStyle = color;
            context.lineWidth = 1.2;
            context.beginPath();
            context.arc(pointer.x, pointer.y, FIELD_RADIUS, 0, Math.PI * 2);
            context.stroke();
            context.fillStyle = color;
            context.beginPath();
            context.arc(pointer.x, pointer.y, 3, 0, Math.PI * 2);
            context.fill();
        };

        const draw = () => {
            if (width === 0 || height === 0) {
                return;
            }

            context.globalCompositeOperation = 'source-over';
            context.fillStyle = '#12100e';
            context.fillRect(0, 0, width, height);

            const field = readField();
            const fieldContext = readContext();

            drawArrows(field, fieldContext);
            drawPointer();

            context.globalCompositeOperation = 'lighter';

            for (const particle of particles) {
                const t = lifeFraction(particle);
                const alpha = Math.sin(t * Math.PI) * 0.55;
                const radius = 2.2 + (1 - t) * 2.4;

                context.fillStyle = `rgba(255, 184, 112, ${alpha})`;
                context.beginPath();
                context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
                context.fill();
            }

            context.globalCompositeOperation = 'source-over';
        };

        const seedParticles = () => {
            particles = Array.from({ length: PARTICLE_COUNT }, () => {
                const particle = spawnParticle(width, height, rand);

                return { ...particle, age: rand() * particle.lifetime };
            });
        };

        const resize = () => {
            const rect = canvas.getBoundingClientRect();

            if (rect.width === 0 || rect.height === 0) {
                return;
            }

            const nextWidth = rect.width;
            const nextHeight = rect.height;

            if (nextWidth === width && nextHeight === height) {
                return;
            }

            const dpr = Math.min(window.devicePixelRatio || 1, 2);

            width = nextWidth;
            height = nextHeight;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
            seedParticles();
            draw();
        };

        const tick = (now: number) => {
            frameId = 0;

            if (isDeadMotion) {
                return;
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;
            time += dt;

            const field = readField();
            const fieldContext = readContext();
            const fieldStep = { field, context: fieldContext };
            const nextParticles: Particle[] = [];

            for (const particle of particles) {
                const next = stepParticle(particle, dt, FORCES, fieldStep);
                const isOutside =
                    next.x < -30 || next.x > width + 30 || next.y < -30 || next.y > height + 30;

                nextParticles.push(
                    isDead(next) || isOutside ? spawnParticle(width, height, rand) : next,
                );
            }

            particles = nextParticles;
            draw();
            frameId = requestAnimationFrame(tick);
        };

        const startOrPause = (paused: boolean) => {
            isDeadMotion = paused;
            setIsPaused(paused);

            if (paused) {
                cancelAnimationFrame(frameId);
                frameId = 0;
                draw();

                return;
            }

            lastTime = 0;
            frameId = requestAnimationFrame(tick);
        };

        const handlePointerMove = (event: PointerEvent) => {
            const rect = canvas.getBoundingClientRect();

            pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };

            if (isDeadMotion) {
                draw();
            }
        };

        const handlePointerLeave = () => {
            pointer = null;

            if (isDeadMotion) {
                draw();
            }
        };

        controllerRef.current = {
            togglePause: () => {
                startOrPause(!isDeadMotion);
            },
            redraw: () => {
                draw();
            },
        };

        const handleMotionChange = (event: MediaQueryListEvent) => {
            startOrPause(event.matches);
        };

        const observer = new ResizeObserver(resize);

        canvas.addEventListener('pointermove', handlePointerMove);
        canvas.addEventListener('pointerleave', handlePointerLeave);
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
            canvas.removeEventListener('pointermove', handlePointerMove);
            canvas.removeEventListener('pointerleave', handlePointerLeave);
        };
    }, []);

    const toggleVortex = () => {
        const next = !vortexRef.current;

        vortexRef.current = next;
        setShowVortex(next);
        controllerRef.current?.redraw();
    };

    const toggleFlow = () => {
        const next = !flowRef.current;

        flowRef.current = next;
        setShowFlow(next);
        controllerRef.current?.redraw();
    };

    const cyclePointer = () => {
        const next = nextPointerMode(pointerModeRef.current);

        pointerModeRef.current = next;
        setPointerMode(next);
        controllerRef.current?.redraw();
    };

    const pointerLabel = pointerModeLabel(pointerMode);

    return (
        <figure className="demo">
            <div className="demo-stage">
                <canvas
                    ref={canvasRef}
                    className="demo-canvas"
                    aria-label="Grille de flèches montrant un champ de forces et particules qui le suivent : tourbillon autour du centre, flux sinusoïdal, et curseur qui attire ou repousse."
                />
            </div>
            <div className="demo-hud">
                <span>
                    Les flèches sont le vecteur force <code>F(x, y)</code> échantillonné sur une
                    grille ; les particules suivent le même champ.
                </span>
                <span className="demo-actions">
                    <button type="button" onClick={toggleVortex}>
                        Tourbillon : {showVortex ? 'actif' : 'inactif'}
                    </button>
                    <button type="button" onClick={toggleFlow}>
                        Flux : {showFlow ? 'actif' : 'inactif'}
                    </button>
                    <button type="button" onClick={cyclePointer}>
                        Curseur : {pointerLabel}
                    </button>
                    <button type="button" onClick={() => controllerRef.current?.togglePause()}>
                        {isPaused ? 'Reprendre' : 'Pause'}
                    </button>
                </span>
            </div>
            <figcaption>
                Survole le canvas pour déplacer l'aimant. Le <strong>tourbillon</strong> tourne
                autour du centre, le <strong>flux</strong> ondule sans source ni puits, et le{' '}
                <strong>curseur</strong> attire (ou repousse) dans un rayon de {FIELD_RADIUS} px.
                Coupe chaque composante pour voir sa contribution : les champs s'additionnent
                simplement, comme la gravité et le vent.
            </figcaption>
        </figure>
    );
}
