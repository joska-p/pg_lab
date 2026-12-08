import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { Clock } from '@repo/glaze/core/time/Clock';
import { CameraControls } from '@repo/glaze/react/CameraControls';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState, useRef, useLayoutEffect, useMemo } from 'react';

import { Controls } from './components/Controls.tsx';
import { Scene } from './components/Scene.tsx';
import {
    DEFAULT_CELL_SIZE,
    DEFAULT_COLS,
    DEFAULT_ROWS,
    setCols,
    setRows,
    useCellSize,
} from './stores/simulationStore.ts';

// 8 ticks par seconde : assez lent pour suivre les générations à l'œil.
const TICK_INTERVAL_SECONDS = 1 / 8;

/** Scénario Conway minimal validant les cadences init/tick/frame et le ping-pong. */
export function Experiment() {
    const [clock] = useState(new Clock({ tickIntervalSeconds: TICK_INTERVAL_SECONDS }));

    const containerRef = useRef<HTMLDivElement>(null);
    const cellSizeCss = useCellSize();

    const uniforms = useMemo(() => {
        const dpr = globalThis.devicePixelRatio || 1;
        const cellSizePhys = Math.max(1, DEFAULT_CELL_SIZE * dpr);
        return new Uniforms({
            uBrushRadius: 0.5,
            uShowGrid: 0,
            uGridDims: [DEFAULT_COLS, DEFAULT_ROWS],
            uCellSize: [cellSizePhys, cellSizePhys],
        });
    }, []);

    useLayoutEffect(() => {
        const container = containerRef.current;
        if (!container) {
            return;
        }

        const updateGridDimensions = () => {
            const dpr = globalThis.devicePixelRatio || 1;
            const drawingWidth = Math.max(1, Math.round(container.clientWidth * dpr));
            const drawingHeight = Math.max(1, Math.round(container.clientHeight * dpr));
            const cellSizePhys = Math.max(1, cellSizeCss * dpr);
            const cols = Math.max(1, Math.ceil(drawingWidth / cellSizePhys));
            const rows = Math.max(1, Math.ceil(drawingHeight / cellSizePhys));

            setCols(cols);
            setRows(rows);
            uniforms.set('uGridDims', [cols, rows]);
            uniforms.set('uCellSize', [cellSizePhys, cellSizePhys]);
        };

        updateGridDimensions();

        const observer = new ResizeObserver(updateGridDimensions);
        observer.observe(container);
        return () => observer.disconnect();
    }, [cellSizeCss, uniforms]);

    return (
        <GlazeProvider clock={clock} uniforms={uniforms}>
            <ExperimentLayout
                panel={
                    <ErrorBoundary showStack={import.meta.env.DEV}>
                        <Controls />
                    </ErrorBoundary>
                }
            >
                <ErrorBoundary showStack={import.meta.env.DEV}>
                    <div ref={containerRef} style={{ width: '100%', height: '100%' }}>
                        <Scene />
                    </div>
                </ErrorBoundary>
            </ExperimentLayout>
            <CameraControls enablePan={true} enableZoom={true} />
        </GlazeProvider>
    );
}
