import { useEffect, useRef, useEffectEvent } from 'react';

import { lerp, paletteIndex } from '../../core/color';
import { spawnFromEmitter } from '../../core/emitter';
import { lifeFraction, stepParticles } from '../../core/particle';
import type { Particle } from '../../core/particle';
import { getEffectEntry } from './effects';
import type { EffectEntry } from './effects';
import { createSpritePalette } from './sprite';
import { useEmitterEffect, useWind } from './store';

const MAX_DT = 1 / 30;

function spawnParticle(
    width: number,
    height: number,
    effect: EffectEntry,
    rand: () => number,
): Particle {
    const originX = width * 0.5;
    const originY = height * (effect.id === 'sparks' ? 0.8 : 0.86);

    return spawnFromEmitter(originX, originY, effect.emitter, rand);
}

export function Scene() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const effectId = useEmitterEffect();
    const effect = getEffectEntry(effectId);
    const wind = useWind();
    const getWind = useEffectEvent(() => wind);

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const context = canvas.getContext('2d');

        if (context === null) {
            return;
        }

        const spritePalette = createSpritePalette(effect.stops, 16);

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

            context.globalCompositeOperation = effect.blendMode;

            for (const particle of current) {
                const t = lifeFraction(particle);
                const alpha = Math.sin(t * Math.PI) * effect.peakAlpha;
                const radius = lerp(effect.startRadius, effect.endRadius, t);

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

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            emitAccumulator += effect.emitRate * dt;

            while (emitAccumulator >= 1) {
                particles.push(spawnParticle(width, height, effect, Math.random));
                emitAccumulator -= 1;
            }

            particles = stepParticles(particles, dt, { ...effect.forces, wind: getWind() });
            draw(particles, effect.background);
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
    }, [effect]);

    return <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />;
}
