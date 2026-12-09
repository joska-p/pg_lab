import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { Clock } from '@repo/glaze/core/time/Clock';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import { Controls } from './Controls';
import { getPatternIndex } from './patterns';
import { Scene } from './Scene';
import {
    useAnisotropy,
    useDepth,
    useEnamelHue,
    useFlinque,
    useFrequency,
    usePattern,
    useTwist,
} from './store';

export function Experiment() {
    const [clock] = useState(() => new Clock());

    const pattern = usePattern();
    const depth = useDepth();
    const frequency = useFrequency();
    const twist = useTwist();
    const anisotropy = useAnisotropy();
    const flinque = useFlinque();
    const enamelHue = useEnamelHue();

    const uniform = new Uniforms({
        uPattern: getPatternIndex(pattern),
        uDepth: depth,
        uFrequency: frequency,
        uTwist: twist,
        uAnisotropy: anisotropy,
        uFlinque: flinque,
        uEnamelHue: enamelHue,
    });

    return (
        <GlazeProvider clock={clock} pointer={null} view={null} uniforms={uniform}>
            <ExperimentLayout
                panel={
                    <ErrorBoundary showStack={import.meta.env.DEV}>
                        <Controls />
                    </ErrorBoundary>
                }
            >
                <ErrorBoundary showStack={import.meta.env.DEV}>
                    <Scene />
                </ErrorBoundary>
            </ExperimentLayout>
        </GlazeProvider>
    );
}
