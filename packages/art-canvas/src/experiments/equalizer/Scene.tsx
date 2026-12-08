import type { PipelineDescription } from '@repo/glaze/core/pipeline/types';
import { GlazeCanvas } from '@repo/glaze/react/GlazeCanvas';
import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';

import fragmentShader from './fragment.glsl?raw';

const PIPELINE: PipelineDescription = {
    passes: [
        {
            id: 'display',
            cadence: 'frame',
            fragmentShader,
            target: 'screen',
        },
    ],
};

export function Scene() {
    return (
        <ErrorBoundary showStack={false}>
            <GlazeCanvas pipeline={PIPELINE} />
        </ErrorBoundary>
    );
}
