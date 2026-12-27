import { useEffect, useEffectEvent, useRef } from 'react';
import type { RefObject } from 'react';

import type { Point } from '../core/forceField';
import type { ParticleOverrides, PresetDefinition } from '../core/preset';
import { createCpuParticleEngine } from '../engine/cpuParticleEngine';
import { createGpuParticleEngine } from '../engine/gpuParticleEngine';
import type { EngineKind, ParticleEngine } from '../engine/particleEngine';
import type { RendererKind } from '../render/renderer';
import { createRenderer } from '../render/renderer';

const MAX_DT = 1 / 30;

export interface ParticleCanvasOptions {
    readonly preset: PresetDefinition;
    readonly overrides?: ParticleOverrides;
    readonly renderer?: RendererKind;
    readonly engine?: EngineKind;
}

export function useParticleCanvas(
    options: ParticleCanvasOptions,
): RefObject<HTMLCanvasElement | null> {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const readOptions = useEffectEvent(() => options);
    const rendererKind = options.renderer ?? 'canvas2d';
    const engineKind = options.engine ?? 'cpu';

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const engine: ParticleEngine =
            engineKind === 'gpu'
                ? createGpuParticleEngine(canvas)
                : createCpuParticleEngine(createRenderer(rendererKind)(canvas), Math.random);

        let width = 0;
        let height = 0;
        let frameId = 0;
        let lastTime = 0;
        let activePreset: PresetDefinition | null = null;
        let pointer: Point | null = null;

        const handlePointerMove = (event: PointerEvent) => {
            const rect = canvas.getBoundingClientRect();

            pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
        };

        const handlePointerLeave = () => {
            pointer = null;
        };

        canvas.addEventListener('pointermove', handlePointerMove);
        canvas.addEventListener('pointerleave', handlePointerLeave);

        const resize = () => {
            const rect = canvas.getBoundingClientRect();

            if (rect.width === 0 || rect.height === 0) {
                return;
            }

            const dpr = Math.min(window.devicePixelRatio, 2);

            width = rect.width;
            height = rect.height;
            engine.resize(width, height, dpr);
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
                engine.setPreset(preset);
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            engine.advance(dt, { width, height }, { ...overrides, pointer });
            engine.draw();
            frameId = requestAnimationFrame(tick);
        };

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        resize();
        frameId = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(frameId);
            observer.disconnect();
            engine.dispose();
            canvas.removeEventListener('pointermove', handlePointerMove);
            canvas.removeEventListener('pointerleave', handlePointerLeave);
        };
    }, [engineKind, rendererKind]);

    return canvasRef;
}
