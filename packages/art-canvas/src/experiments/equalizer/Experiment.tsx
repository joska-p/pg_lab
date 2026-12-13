import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useEffect, useState } from 'react';

import { useDivisions, useLightness, useChroma } from '../equalizer/store';
import type { ExperimentProps } from '../types';
import { Controls } from './Controls';
import { Scene } from './Scene';

export function Experiment({ selector }: ExperimentProps) {
    const divisions = useDivisions();
    const lightness = useLightness();
    const chroma = useChroma();
    const [uniforms] = useState(
        () => new Uniforms({ uDivisions: divisions, uLightness: lightness, uChroma: chroma }),
    );
    useEffect(() => {
        uniforms.set('uDivisions', divisions);
        uniforms.set('uLightness', lightness);
        uniforms.set('uChroma', chroma);
    }, [uniforms, divisions, lightness, chroma]);

    return (
        <GlazeProvider clock={null} uniforms={uniforms}>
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
