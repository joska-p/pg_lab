import { useEffect, useRef } from 'react';

import {
    createParticle,
    isDead,
    lifeFraction,
    stepParticle,
} from '../classroom/snapshots/lesson01';
import type { Particle } from '../classroom/snapshots/lesson01';

const MAX_DT = 1 / 30;

function spawn(width: number, height: number): Particle {
    return createParticle(width * 0.5, height * 0.78, (Math.random() - 0.5) * 220, -360, 1.6);
}

export function Scene() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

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
        let particle: Particle | null = null;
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

        const draw = (current: Particle) => {
            context.clearRect(0, 0, width, height);

            const life = lifeFraction(current);
            const alpha = 1 - life;
            const radius = 5 + 5 * alpha;

            context.globalAlpha = alpha;
            context.fillStyle = '#bd5428';
            context.beginPath();
            context.arc(current.x, current.y, radius, 0, Math.PI * 2);
            context.fill();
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

            particle ??= spawn(width, height);

            particle = stepParticle(particle, dt);

            if (isDead(particle)) {
                particle = spawn(width, height);
            }

            draw(particle);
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
    }, []);

    return (
        <>
            <h1>Exercice 01 — Une particule, trois équations</h1>
            <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
        </>
    );
}
