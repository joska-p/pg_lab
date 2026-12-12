import type { PipelineDescription } from '@repo/glaze/core/pipeline/types';
import { GlazeCanvas } from '@repo/glaze/react/GlazeCanvas';
import { useMemo } from 'react';

import BRUSH_FRAGMENT_SHADER from '../shaders/brush.glsl?raw';
import DISPLAY_FRAGMENT_SHADER from '../shaders/display.glsl?raw';
import GRID_FRAGMENT_SHADER from '../shaders/grid.glsl?raw';
import SEED_FRAGMENT_SHADER from '../shaders/seed.glsl?raw';
import STEP_FRAGMENT_SHADER from '../shaders/step.glsl?raw';
import { useCols, useRows, useEdgeBehaviour } from '../stores/simulationStore';

export function Scene() {
    const cols = useCols();
    const rows = useRows();
    const edgeBehaviour = useEdgeBehaviour();

    const pipeline = useMemo<PipelineDescription>(
        () => ({
            resources: [
                {
                    id: 'state',
                    width: cols,
                    height: rows,
                    wrap: edgeBehaviour,
                },
            ],
            passes: [
                {
                    id: 'seed',
                    cadence: 'init',
                    fragmentShader: SEED_FRAGMENT_SHADER,
                    target: { resource: 'state' },
                },
                {
                    id: 'brush',
                    cadence: 'frame',
                    fragmentShader: BRUSH_FRAGMENT_SHADER,
                    reads: [{ uniform: 'uState', resource: 'state' }],
                    target: { resource: 'state' },
                },
                {
                    id: 'step',
                    cadence: 'tick',
                    fragmentShader: STEP_FRAGMENT_SHADER,
                    reads: [{ uniform: 'uState', resource: 'state' }],
                    target: { resource: 'state' },
                },
                {
                    id: 'display',
                    cadence: 'frame',
                    fragmentShader: DISPLAY_FRAGMENT_SHADER,
                    reads: [{ uniform: 'uState', resource: 'state' }],
                    target: 'screen',
                },
                {
                    id: 'grid',
                    cadence: 'frame',
                    fragmentShader: GRID_FRAGMENT_SHADER,
                    target: 'screen',
                    blend: 'alpha',
                },
            ],
        }),
        [cols, rows, edgeBehaviour],
    );

    return <GlazeCanvas pipeline={pipeline} />;
}
