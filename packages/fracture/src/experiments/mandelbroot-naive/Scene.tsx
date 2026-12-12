import type { PipelineDescription } from '@repo/glaze/core/pipeline/types';
import { GlazeCanvas } from '@repo/glaze/react/GlazeCanvas';

import MANDELBROT_FRAGMENT_SHADER from './fragment-claude.glsl?raw';

const FRACTAL_PIPELINE: PipelineDescription = {
    passes: [
        {
            id: 'mandelbrot',
            cadence: 'frame',
            fragmentShader: MANDELBROT_FRAGMENT_SHADER,
            target: 'screen',
        },
    ],
};

export function Scene() {
    return <GlazeCanvas pipeline={FRACTAL_PIPELINE} />;
}
