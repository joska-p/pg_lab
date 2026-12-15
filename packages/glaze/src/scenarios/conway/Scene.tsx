import { useState } from 'react';

import type { PipelineDescription } from '../../core/pipeline/types.ts';
import { GlazeCanvas } from '../../react/GlazeCanvas.tsx';
import BRUSH_FRAGMENT_SHADER from './brush.glsl?raw';
import DISPLAY_FRAGMENT_SHADER from './display.glsl?raw';
import GRID_FRAGMENT_SHADER from './grid.glsl?raw';
import SEED_FRAGMENT_SHADER from './seed.glsl?raw';
import STEP_FRAGMENT_SHADER from './step.glsl?raw';

const GRID_SIZE = 128;

const CONWAY_PIPELINE: PipelineDescription = {
    resources: [
        {
            id: 'state',
            width: GRID_SIZE,
            height: GRID_SIZE,
            wrap: 'repeat',
        },
    ],
    passes: [
        {
            id: 'seed',
            cadence: 'init',
            fragmentShader: SEED_FRAGMENT_SHADER,
            reads: [{ uniform: 'uState', resource: 'state' }],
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
            reads: [{ uniform: 'uState', resource: 'state' }],
            target: 'screen',
            blend: 'alpha',
        },
    ],
};

export function Scene() {
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    return (
        <>
            <GlazeCanvas
                pipeline={CONWAY_PIPELINE}
                onError={(error) => setErrorMessage(error.message)}
            />
            {errorMessage && (
                <div
                    role="alert"
                    style={{
                        position: 'absolute',
                        bottom: 12,
                        left: 12,
                        padding: '8px 12px',
                        borderRadius: 6,
                        background: 'rgba(153, 27, 27, 0.9)',
                        color: '#fff',
                        fontFamily: 'monospace',
                        fontSize: 13,
                    }}
                >
                    {errorMessage}
                </div>
            )}
        </>
    );
}
