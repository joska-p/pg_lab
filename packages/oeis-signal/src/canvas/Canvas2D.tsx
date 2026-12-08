import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';

import { Canvas2DRuntime } from './Canvas2DRuntime';

export interface Canvas2DProps {
    /**
     * Called each frame. The canvas is sized and the context scaled by the device pixel ratio
     * first.
     */
    onFrame?: (runtime: Canvas2DRuntime) => void;
    style?: CSSProperties;
}

/**
 * Canvas2D — a Canvas2D canvas driven by a Canvas2DRuntime.
 *
 * The runtime owns sizing, DPR, and the frame loop. Drawing state, clearing, layout, and styles
 * stay in the application.
 */
export function Canvas2D({ onFrame, style }: Canvas2DProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;

        if (!canvas || !onFrame) {
            return;
        }

        const runtime = new Canvas2DRuntime(canvas);
        const unsubscribe = runtime.onFrame(onFrame);

        return () => {
            unsubscribe();
            runtime.destroy();
        };
    }, [onFrame]);

    return (
        <canvas
            ref={canvasRef}
            style={{
                display: 'block',
                width: '100%',
                height: '100%',
                ...style,
            }}
        />
    );
}
