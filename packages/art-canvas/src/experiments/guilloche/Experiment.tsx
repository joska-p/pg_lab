import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { Clock } from '@repo/glaze/core/time/Clock';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useEffect, useState } from 'react';

import type { ExperimentProps } from '../types';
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

export function Experiment({ selector }: ExperimentProps) {
    const [clock] = useState(() => new Clock());

    const pattern = usePattern();
    const depth = useDepth();
    const frequency = useFrequency();
    const twist = useTwist();
    const anisotropy = useAnisotropy();
    const flinque = useFlinque();
    const enamelHue = useEnamelHue();

    const [uniforms] = useState(
        () =>
            new Uniforms({
                uPattern: getPatternIndex(pattern),
                uDepth: depth,
                uFrequency: frequency,
                uTwist: twist,
                uAnisotropy: anisotropy,
                uFlinque: flinque,
                uEnamelHue: enamelHue,
            }),
    );

    useEffect(() => {
        uniforms.set('uPattern', getPatternIndex(pattern));
        uniforms.set('uDepth', depth);
        uniforms.set('uFrequency', frequency);
        uniforms.set('uTwist', twist);
        uniforms.set('uAnisotropy', anisotropy);
        uniforms.set('uFlinque', flinque);
        uniforms.set('uEnamelHue', enamelHue);
    }, [uniforms, pattern, depth, frequency, twist, anisotropy, flinque, enamelHue]);

    return (
        <GlazeProvider clock={clock} pointer={null} view={null} uniforms={uniforms}>
            <ExperimentLayout
                panel={
                    <ControlPanel>
                        {selector}
                        <Controls />
                    </ControlPanel>
                }
            >
                <Scene />
            </ExperimentLayout>
        </GlazeProvider>
    );
}
