import { useEffect, useEffectEvent, useRef } from 'react';
import type { RefObject } from 'react';

import type { ParticleOverrides, PresetDefinition } from '../core/preset';
import type { RendererKind } from '../render/renderer';
import { createRenderer } from '../render/renderer';
import { createParticleSystem } from '../runtime/particleSystem';

const MAX_DT = 1 / 30;

export interface ParticleCanvasOptions {
    readonly preset: PresetDefinition;
    readonly overrides?: ParticleOverrides;
    readonly renderer?: RendererKind;
}

export function useParticleCanvas(
    options: ParticleCanvasOptions,
): RefObject<HTMLCanvasElement | null> {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const readOptions = useEffectEvent(() => options);
    const rendererKind = options.renderer ?? 'canvas2d';

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const renderer = createRenderer(rendererKind)(canvas);
        const system = createParticleSystem(Math.random);

        let width = 0;
        let height = 0;
        let frameId = 0;
        let lastTime = 0;
        let activePreset: PresetDefinition | null = null;

        const resize = () => {
            const rect = canvas.getBoundingClientRect();

            if (rect.width === 0 || rect.height === 0) {
                return;
            }

            const dpr = Math.min(window.devicePixelRatio, 2);

            width = rect.width;
            height = rect.height;
            renderer.resize(width, height, dpr);
        };

        const tick = (now: number) => {
            if (width === 0 || height === 0) {
                resize();
                lastTime = now;
                frameId = requestAnimationFrame(tick);

                return;
            }

            const { preset, overrides } = readOptions();

            if (preset !== activePreset) {
                activePreset = preset;
                renderer.setPreset(preset);
                system.reset();
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            system.advance(dt, preset, { width, height }, overrides);
            renderer.draw(system.particles);
            frameId = requestAnimationFrame(tick);
        };

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        resize();
        frameId = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(frameId);
            observer.disconnect();
            renderer.dispose();
        };
    }, [rendererKind]);

    return canvasRef;
}
