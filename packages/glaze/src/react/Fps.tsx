import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import type { Engine } from '../core/engine/Engine.ts';
import { useEngine } from './hooks.ts';

export interface FpsProps {
    readonly className?: string;
    readonly style?: CSSProperties;
    /** React state update interval in ms. Defaults to 250. */
    readonly updateIntervalMs?: number;
    /** Exponential smoothing factor (0..1, 1 = no smoothing). Defaults to 0.1. */
    readonly smoothing?: number;
}

const IDLE_TIMEOUT_MIN_MS = 1000;
const IDLE_TIMEOUT_UPDATE_FACTOR = 4;

/** After this delay without a frame, the engine is considered idle and FPS drops back to zero. */
function computeIdleTimeoutMs(updateIntervalMs: number): number {
    return Math.max(IDLE_TIMEOUT_MIN_MS, updateIntervalMs * IDLE_TIMEOUT_UPDATE_FACTOR);
}

function subscribeFps(
    engine: Engine,
    onSample: (fps: number, timestampMilliseconds: number) => void,
) {
    return engine.subscribeFrame((frame) => {
        if (frame.deltaSeconds > 0) {
            onSample(1 / frame.deltaSeconds, frame.timestampMilliseconds);
        }
    });
}

function smoothFps(previous: number, next: number, smoothing: number): number {
    if (previous === 0) {
        return next;
    }
    const clamped = Math.min(1, Math.max(0, smoothing));
    return previous * (1 - clamped) + next * clamped;
}

function useFps(updateIntervalMs: number, smoothing: number): number | null {
    const engine = useEngine();
    const [fps, setFps] = useState<number | null>(null);
    const [activeEngine, setActiveEngine] = useState<Engine | null>(null);
    const fpsRef = useRef(0);
    const lastUpdateRef = useRef(0);

    if (engine !== activeEngine) {
        setActiveEngine(engine);
        setFps(null);
    }

    useEffect(() => {
        if (!engine) {
            return;
        }

        fpsRef.current = 0;
        lastUpdateRef.current = 0;
        let idleTimeout: ReturnType<typeof setTimeout> | null = null;

        function clearIdleTimeout(): void {
            if (idleTimeout !== null) {
                clearTimeout(idleTimeout);
                idleTimeout = null;
            }
        }

        function scheduleIdleTimeout(): void {
            clearIdleTimeout();
            idleTimeout = setTimeout(() => {
                idleTimeout = null;
                fpsRef.current = 0;
                setFps(0);
            }, computeIdleTimeoutMs(updateIntervalMs));
        }

        const unsubscribe = subscribeFps(engine, (nextFps, timestampMilliseconds) => {
            fpsRef.current = smoothFps(fpsRef.current, nextFps, smoothing);
            if (timestampMilliseconds - lastUpdateRef.current >= updateIntervalMs) {
                lastUpdateRef.current = timestampMilliseconds;
                setFps(Math.round(fpsRef.current));
            }
            scheduleIdleTimeout();
        });

        return () => {
            clearIdleTimeout();
            unsubscribe();
        };
    }, [engine, smoothing, updateIntervalMs]);

    return fps;
}

/**
 * Small debug FPS readout. Renders `null` until the engine has produced a frame so it never shows a
 * misleading value.
 */
export function Fps({ className, style, updateIntervalMs = 250, smoothing = 0.1 }: FpsProps) {
    const fps = useFps(updateIntervalMs, smoothing);

    if (fps === null) {
        return null;
    }

    return (
        <span className={className} style={style}>
            {fps} fps
        </span>
    );
}
