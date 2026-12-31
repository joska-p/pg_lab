import { useEffect, useEffectEvent, useRef, useState } from 'react';

import type { Particle } from '../../core/particle';
import { stepParticles } from '../../core/particle';
import type { Point } from '../../core/types';
import { DebugOverlay } from '../../react/DebugOverlay';
import type { ParticleStats } from '../../react/useParticleCanvas';
import { createCanvas2DRenderer } from '../../render/canvas2d/canvas2DRenderer';
import { drawFieldOverlay } from './fieldOverlay';
import { NOISE_FIELD_PRESET } from './preset';
import { PARTICLE_CAPACITY, spawnBurst } from './simulation';
import {
    useBurstSize,
    useDrag,
    useNoiseScale,
    useNoiseSpeed,
    useShowField,
    useStrength,
} from './store';

const MAX_DT = 1 / 30;
const STATS_INTERVAL_MS = 250;
const OVERLAY_INTERVAL_MS = 80;
const TRAIL = NOISE_FIELD_PRESET.trail;

export function Scene() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const overlayRef = useRef<HTMLCanvasElement | null>(null);
    const [stats, setStats] = useState<ParticleStats | null>(null);
    const noiseScale = useNoiseScale();
    const noiseSpeed = useNoiseSpeed();
    const strength = useStrength();
    const drag = useDrag();
    const burstSize = useBurstSize();
    const showField = useShowField();

    const readSettings = useEffectEvent(() => ({
        noiseScale,
        noiseSpeed,
        strength,
        drag,
        burstSize,
        showField,
    }));
    const emitStats = useEffectEvent((nextStats: ParticleStats) => {
        setStats(nextStats);
    });

    useEffect(() => {
        const canvas = canvasRef.current;
        const overlay = overlayRef.current;

        if (canvas === null || overlay === null) {
            return;
        }

        const context = overlay.getContext('2d');

        if (context === null) {
            throw new Error("Can't load overlay 2d context");
        }

        const renderer = createCanvas2DRenderer(canvas);

        renderer.setPreset(NOISE_FIELD_PRESET);

        let particles: Particle[] = [];
        let width = 0;
        let height = 0;
        let dpr = 1;
        let frameId = 0;
        let lastTime = 0;
        let elapsed = 0;
        let statsSince = 0;
        let statsFrames = 0;
        let overlayDrawnAt = 0;
        let overlayWasVisible = false;
        let pointer: Point | null = null;

        const pointerFromEvent = (event: PointerEvent): Point => {
            const rect = canvas.getBoundingClientRect();

            return {
                x: event.clientX - rect.left,
                y: event.clientY - rect.top,
            };
        };

        const handlePointerMove = (event: PointerEvent) => {
            pointer = pointerFromEvent(event);
        };

        const handlePointerLeave = () => {
            pointer = null;
        };

        const handlePointerDown = (event: PointerEvent) => {
            if (event.button !== 0) {
                return;
            }

            const point = pointerFromEvent(event);
            const settings = readSettings();

            pointer = point;
            particles = spawnBurst(particles, point, settings.burstSize);
        };

        canvas.addEventListener('pointermove', handlePointerMove);
        canvas.addEventListener('pointerleave', handlePointerLeave);
        canvas.addEventListener('pointerdown', handlePointerDown);

        const resize = () => {
            const rect = canvas.getBoundingClientRect();

            if (rect.width === 0 || rect.height === 0) {
                return;
            }

            width = rect.width;
            height = rect.height;
            dpr = Math.min(window.devicePixelRatio, 2);
            renderer.resize(width, height, dpr);
            overlay.width = Math.round(width * dpr);
            overlay.height = Math.round(height * dpr);
            overlayDrawnAt = 0;
            overlayWasVisible = false;
        };

        const drawOverlay = (settings: ReturnType<typeof readSettings>, now: number) => {
            if (!settings.showField) {
                if (overlayWasVisible) {
                    context.setTransform(dpr, 0, 0, dpr, 0, 0);
                    context.clearRect(0, 0, width, height);
                    overlayWasVisible = false;
                }

                return;
            }

            if (overlayWasVisible && now - overlayDrawnAt < OVERLAY_INTERVAL_MS) {
                return;
            }

            drawFieldOverlay(context, width, height, dpr, elapsed, {
                scale: settings.noiseScale,
                speed: settings.noiseSpeed,
                strength: settings.strength,
            });
            overlayDrawnAt = now;
            overlayWasVisible = true;
        };

        const tick = (now: number) => {
            if (width === 0 || height === 0) {
                resize();
                lastTime = now;
                frameId = window.requestAnimationFrame(tick);

                return;
            }

            const settings = readSettings();
            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;
            elapsed += dt;
            particles = stepParticles(
                particles,
                dt,
                { gravity: 0, drag: settings.drag, wind: 0 },
                {
                    field: [
                        {
                            kind: 'noise',
                            strength: settings.strength,
                            scale: settings.noiseScale,
                            speed: settings.noiseSpeed,
                        },
                    ],
                    context: {
                        time: elapsed,
                        pointer,
                        center: { x: width / 2, y: height / 2 },
                        viewport: { width, height },
                    },
                },
            );
            renderer.draw(particles, dt, TRAIL);
            drawOverlay(settings, now);

            if (statsSince === 0) {
                statsSince = now;
            }

            statsFrames += 1;

            const statsElapsed = now - statsSince;

            if (statsElapsed >= STATS_INTERVAL_MS) {
                emitStats({
                    fps: (statsFrames * 1000) / statsElapsed,
                    frameMs: statsElapsed / statsFrames,
                    width,
                    height,
                    dpr,
                    pixelWidth: canvas.width,
                    pixelHeight: canvas.height,
                    engine: 'cpu',
                    renderer: 'canvas2d',
                    presetId: NOISE_FIELD_PRESET.id,
                    trail: TRAIL,
                    particles: particles.length,
                    capacity: PARTICLE_CAPACITY,
                    pointer: pointer === null ? null : { x: pointer.x, y: pointer.y },
                });
                statsSince = now;
                statsFrames = 0;
            }

            frameId = window.requestAnimationFrame(tick);
        };

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        resize();
        frameId = window.requestAnimationFrame(tick);

        return () => {
            window.cancelAnimationFrame(frameId);
            observer.disconnect();
            renderer.dispose();
            canvas.removeEventListener('pointermove', handlePointerMove);
            canvas.removeEventListener('pointerleave', handlePointerLeave);
            canvas.removeEventListener('pointerdown', handlePointerDown);
        };
    }, []);

    return (
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <canvas
                ref={canvasRef}
                style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'block',
                    width: '100%',
                    height: '100%',
                    cursor: 'crosshair',
                }}
            />
            <canvas
                ref={overlayRef}
                aria-hidden="true"
                style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'block',
                    width: '100%',
                    height: '100%',
                    pointerEvents: 'none',
                }}
            />
            <DebugOverlay stats={stats} />
        </div>
    );
}
