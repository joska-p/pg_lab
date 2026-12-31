import { useEffect, useEffectEvent, useRef } from 'react';
import type { RefObject } from 'react';

import type { ParticleOverrides, PresetDefinition } from '../core/preset';
import { resolveParticleFields } from '../core/preset';
import type { Point, Viewport } from '../core/types';
import { createCpuParticleEngine } from '../engine/cpu/cpuParticleEngine';
import { createGpuParticleEngine } from '../engine/gpu/gpuParticleEngine';
import type { EngineKind, ParticleEngine } from '../engine/types';
import { createRenderer } from '../render/renderer';
import type { RendererKind } from '../render/types';

const MAX_DT = 1 / 30;
const STATS_INTERVAL_MS = 250;

export interface ParticleStats {
    readonly fps: number;
    readonly frameMs: number;
    readonly width: number;
    readonly height: number;
    readonly dpr: number;
    readonly pixelWidth: number;
    readonly pixelHeight: number;
    readonly engine: EngineKind;
    readonly renderer: RendererKind;
    readonly presetId: string;
    readonly trail: number;
    readonly particles: number;
    readonly capacity: number | null;
    readonly pointer: Point | null;
}

export interface ParticleFrame {
    readonly elapsedSeconds: number;
    readonly deltaSeconds: number;
    readonly viewport: Viewport;
    readonly dpr: number;
}

export interface ParticleCanvasOptions {
    readonly preset: PresetDefinition;
    readonly overrides?: ParticleOverrides;
    readonly burstCount?: number;
    readonly renderer?: RendererKind;
    readonly engine?: EngineKind;
    readonly onStats?: (stats: ParticleStats) => void;
    readonly onFrame?: (frame: ParticleFrame) => void;
}

export interface ParticleCanvasApi {
    readonly canvasRef: RefObject<HTMLCanvasElement | null>;
    readonly burst: (origin: Point, count?: number) => void;
}

export function useParticleCanvas(options: ParticleCanvasOptions): ParticleCanvasApi {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const burstRef = useRef<(origin: Point, count?: number) => void>(() => {});
    const readOptions = useEffectEvent(() => options);
    const emitStats = useEffectEvent((stats: ParticleStats) => {
        options.onStats?.(stats);
    });
    const emitFrame = useEffectEvent((frame: ParticleFrame) => {
        options.onFrame?.(frame);
    });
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
        let currentDpr = 1;
        let statsSince = 0;
        let statsFrames = 0;

        const ensurePreset = (preset: PresetDefinition) => {
            if (preset !== activePreset) {
                activePreset = preset;
                engine.setPreset(preset);
            }
        };

        const emitBurst = (origin: Point, requestedCount?: number) => {
            const { preset, overrides, burstCount = 0 } = readOptions();
            const count = requestedCount ?? burstCount;

            if (count <= 0) {
                return;
            }

            ensurePreset(preset);
            engine.burst(origin, count, overrides);
        };

        burstRef.current = emitBurst;

        const pointFromEvent = (event: PointerEvent): Point => {
            const rect = canvas.getBoundingClientRect();

            return { x: event.clientX - rect.left, y: event.clientY - rect.top };
        };

        const handlePointerMove = (event: PointerEvent) => {
            pointer = pointFromEvent(event);
        };

        const handlePointerLeave = () => {
            pointer = null;
        };

        const handlePointerDown = (event: PointerEvent) => {
            if (event.button !== 0) {
                return;
            }

            pointer = pointFromEvent(event);
            emitBurst(pointer);
        };

        canvas.addEventListener('pointermove', handlePointerMove);
        canvas.addEventListener('pointerleave', handlePointerLeave);
        canvas.addEventListener('pointerdown', handlePointerDown);

        const resize = () => {
            const rect = canvas.getBoundingClientRect();

            if (rect.width === 0 || rect.height === 0) {
                return;
            }

            const dpr = Math.min(window.devicePixelRatio, 2);

            width = rect.width;
            height = rect.height;
            currentDpr = dpr;
            engine.resize(width, height, dpr);
        };

        const tick = (now: number) => {
            if (width === 0 || height === 0) {
                resize();
                lastTime = now;
                frameId = requestAnimationFrame(tick);

                return;
            }

            const { preset, overrides, onFrame } = readOptions();

            ensurePreset(preset);

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);
            const viewport = { width, height };

            lastTime = now;

            const elapsedSeconds = engine.advance(dt, viewport, { ...overrides, pointer });

            engine.draw();

            if (onFrame !== undefined) {
                emitFrame({
                    elapsedSeconds,
                    deltaSeconds: dt,
                    viewport,
                    dpr: currentDpr,
                });
            }

            if (statsSince === 0) {
                statsSince = now;
            }

            statsFrames += 1;

            const statsElapsed = now - statsSince;

            if (statsElapsed >= STATS_INTERVAL_MS) {
                const engineStats = engine.getStats();
                const resolved = resolveParticleFields(preset, overrides);

                emitStats({
                    fps: (statsFrames * 1000) / statsElapsed,
                    frameMs: statsElapsed / statsFrames,
                    width,
                    height,
                    dpr: currentDpr,
                    pixelWidth: canvas.width,
                    pixelHeight: canvas.height,
                    engine: engineKind,
                    renderer: engineKind === 'gpu' ? 'webgl' : rendererKind,
                    presetId: preset.id,
                    trail: resolved.trail,
                    particles: engineStats.particles,
                    capacity: engineStats.capacity,
                    pointer: pointer === null ? null : { x: pointer.x, y: pointer.y },
                });
                statsSince = now;
                statsFrames = 0;
            }

            frameId = requestAnimationFrame(tick);
        };

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        resize();
        frameId = requestAnimationFrame(tick);

        return () => {
            burstRef.current = () => {};
            cancelAnimationFrame(frameId);
            observer.disconnect();
            engine.dispose();
            canvas.removeEventListener('pointermove', handlePointerMove);
            canvas.removeEventListener('pointerleave', handlePointerLeave);
            canvas.removeEventListener('pointerdown', handlePointerDown);
        };
    }, [engineKind, rendererKind]);

    return {
        canvasRef,
        burst: (origin, count) => burstRef.current(origin, count),
    };
}
