import { useEffect, useRef } from 'react';

import { createParticle, lifeFraction, stepParticles } from '../../core/particle';
import type { Particle } from '../../core/particle';
import { useDrag, useEmitRate, useGravity } from './store';

const MAX_DT = 1 / 30;

function spawn(width: number, height: number): Particle {
    return createParticle(
        width * 0.5 + (Math.random() - 0.5) * 26,
        height * 0.86,
        (Math.random() - 0.5) * 85,
        -120 - Math.random() * 140,
        0.9 + Math.random() * 0.9,
    );
}

export function Scene() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const emitRate = useEmitRate();
    const gravity = useGravity();
    const drag = useDrag();

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const context = canvas.getContext('2d');

        if (context === null) {
            return;
        }

        let width = 0;
        let height = 0;
        let particles: Particle[] = [];
        let emitAccumulator = 0;
        let frameId = 0;
        let lastTime = 0;

        const resize = () => {
            const rect = canvas.getBoundingClientRect();

            if (rect.width === 0 || rect.height === 0) {
                return;
            }

            const dpr = Math.min(window.devicePixelRatio, 2);

            width = rect.width;
            height = rect.height;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        const draw = (current: readonly Particle[]) => {
            // Lesson 04 practice: fill a dark background, enable 'lighter' blending,
            // and interpolate the particle color along lifeFraction(particle) via src/core/color.ts.
            context.clearRect(0, 0, width, height);
            context.fillStyle = '#bd5428';

            for (const particle of current) {
                const alpha = 1 - lifeFraction(particle);
                const radius = 3 + 7 * alpha;

                context.globalAlpha = alpha;
                context.beginPath();
                context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
                context.fill();
            }

            context.globalAlpha = 1;
        };

        const tick = (now: number) => {
            if (width === 0 || height === 0) {
                resize();
                lastTime = now;
                frameId = requestAnimationFrame(tick);

                return;
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            emitAccumulator += emitRate * dt;

            while (emitAccumulator >= 1) {
                particles.push(spawn(width, height));
                emitAccumulator -= 1;
            }

            particles = stepParticles(particles, dt, { gravity, drag });
            draw(particles);
            frameId = requestAnimationFrame(tick);
        };

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        resize();
        frameId = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(frameId);
            observer.disconnect();
        };
    }, [emitRate, gravity, drag]);

    return (
        <>
            <h1>Leçon 04 — Couleur de vie &amp; mélange additif</h1>
            <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
        </>
    );
}
