import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

import type { Engine } from '../core/engine/Engine.ts';
import { useEngine } from './hooks.ts';

export interface FpsProps {
    readonly className?: string;
    readonly style?: CSSProperties;
    /** React display-update throttle in ms (measurement is unaffected). Defaults to 250. */
    readonly updateIntervalMs?: number;
}

/** Non-overlapping measurement window in ms (#19). */
const MEASUREMENT_WINDOW_MS = 500;
const IDLE_TIMEOUT_MIN_MS = 1000;
const IDLE_TIMEOUT_UPDATE_FACTOR = 4;

/** After this delay without a frame, the engine is considered idle and FPS drops back to zero. */
function computeIdleTimeoutMs(updateIntervalMs: number): number {
    return Math.max(IDLE_TIMEOUT_MIN_MS, updateIntervalMs * IDLE_TIMEOUT_UPDATE_FACTOR);
}

function useFps(updateIntervalMs: number): number | null {
    const engine = useEngine();
    const [fps, setFps] = useState<number | null>(null);
    const [activeEngine, setActiveEngine] = useState<Engine | null>(null);

    if (engine !== activeEngine) {
        setActiveEngine(engine);
        setFps(null);
    }

    useEffect(() => {
        if (!engine) {
            return;
        }

        // Measurement state lives in this subscription closure: a new Engine
        // identity (or a re-subscription) starts the metric from scratch (#19).
        let windowStartMs: number | null = null;
        let windowFrameCount = 0;
        let hasCompletedWindow = false;
        let hasSeenFrame = false;
        let lastFrameMs: number | null = null;
        // Frame-timestamp domain of the last display update. Starts unset so the
        // first frame and the first completed window display immediately, without
        // ever comparing against absolute RAF time zero.
        let lastDisplayMs: number | null = null;
        let idleTimeout: ReturnType<typeof setTimeout> | null = null;
        const idleTimeoutMs = computeIdleTimeoutMs(updateIntervalMs);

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
                // Recovery after idle starts a fresh measurement window.
                windowStartMs = null;
                windowFrameCount = 0;
                if (lastFrameMs !== null) {
                    lastDisplayMs = lastFrameMs + idleTimeoutMs;
                }
                setFps(0);
            }, idleTimeoutMs);
        }

        const unsubscribe = engine.subscribeFrame((frame) => {
            const ts = frame.timestampMilliseconds;
            lastFrameMs = ts;

            if (!hasSeenFrame) {
                hasSeenFrame = true;
                lastDisplayMs = ts;
                setFps(0);
            }

            if (windowStartMs === null) {
                windowStartMs = ts;
                windowFrameCount = 1;
            } else if (ts - windowStartMs >= MEASUREMENT_WINDOW_MS) {
                const sample = Math.round((windowFrameCount * 1000) / (ts - windowStartMs));
                const isFirstWindow = !hasCompletedWindow;
                hasCompletedWindow = true;
                if (
                    isFirstWindow ||
                    lastDisplayMs === null ||
                    ts - lastDisplayMs >= updateIntervalMs
                ) {
                    lastDisplayMs = ts;
                    setFps(sample);
                }
                windowStartMs = ts;
                windowFrameCount = 1;
            } else {
                windowFrameCount += 1;
            }

            scheduleIdleTimeout();
        });

        return () => {
            clearIdleTimeout();
            unsubscribe();
        };
    }, [engine, updateIntervalMs]);

    return fps;
}

/**
 * Small debug FPS readout (#19): measures `frames * 1000 / elapsed` over non-overlapping 500 ms
 * windows of rendered frames. Shows `- fps` before the first frame, `0 fps` from the first frame
 * until a window completes and again after `max(1000, 4 * updateIntervalMs)` ms without a frame.
 */
export function Fps({ className, style, updateIntervalMs = 250 }: FpsProps) {
    if (!Number.isFinite(updateIntervalMs) || updateIntervalMs <= 0) {
        throw new Error('Fps: updateIntervalMs must be finite and strictly positive.');
    }

    const fps = useFps(updateIntervalMs);

    return (
        <span className={className} style={style}>
            {fps === null ? '- fps' : `${fps} fps`}
        </span>
    );
}
