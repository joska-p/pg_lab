import { useEffect, useRef, useEffectEvent } from 'react';

import type { Rgb } from '../../core/color';
import { paletteIndex } from '../../core/color';
import { createParticle, lifeFraction, stepParticles } from '../../core/particle';
import type { Particle } from '../../core/particle';
import { createSpritePalette } from './sprite';
import { useBackgroundColor, useDrag, useEmitRate, useGravity } from './store';

const MAX_DT = 1 / 30;
const FIRE_STOPS: readonly Rgb[] = [
    { r: 255, g: 244, b: 190 },
    { r: 255, g: 138, b: 28 },
    { r: 189, g: 40, b: 16 },
];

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
    const backgroundColor = useBackgroundColor();

    const readSettings = useEffectEvent(() => ({
        emitRateSafe: emitRate,
        gravitySafe: gravity,
        dragSafe: drag,
        backgroundColorSafe: backgroundColor,
    }));

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const context = canvas.getContext('2d');

        if (context === null) {
            return;
        }

        const spritePalette = createSpritePalette(FIRE_STOPS, 16);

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

        const draw = (current: readonly Particle[], fillStyle: string) => {
            context.globalCompositeOperation = 'source-over';
            context.globalAlpha = 1;
            context.fillStyle = fillStyle;
            context.fillRect(0, 0, width, height);

            context.globalCompositeOperation = 'lighter';

            for (const particle of current) {
                const t = lifeFraction(particle);
                const alpha = Math.sin(t * Math.PI) * 0.45;
                const radius = 10 + 18 * (0.4 + 0.6 * (1 - t));

                if (!spritePalette) {
                    continue;
                }

                const sprite = spritePalette[paletteIndex(t, spritePalette.length)];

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

        const tick = (now: number) => {
            if (width === 0 || height === 0) {
                resize();
                lastTime = now;
                frameId = requestAnimationFrame(tick);

                return;
            }

            const { emitRateSafe, gravitySafe, dragSafe, backgroundColorSafe } = readSettings();

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            emitAccumulator += emitRateSafe * dt;

            while (emitAccumulator >= 1) {
                particles.push(spawn(width, height));
                emitAccumulator -= 1;
            }

            particles = stepParticles(particles, dt, { gravity: gravitySafe, drag: dragSafe });
            draw(particles, backgroundColorSafe);
            frameId = requestAnimationFrame(tick);
        };

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        resize();
        frameId = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(frameId);
            observer.disconnect();
            spritePalette.forEach((sprite) => sprite.close());
        };
    }, []);

    return (
        <>
            <h1>Leçon 05 — Sprites doux &amp; palette hors écran</h1>
            <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
        </>
    );
}
