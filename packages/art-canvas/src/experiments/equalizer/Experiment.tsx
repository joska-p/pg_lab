import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';

import { useDivisions, useLightness, useChroma } from '../equalizer/store';
import { Controls } from './Controls';
import { Scene } from './Scene';

export function Experiment() {
    const divisions = useDivisions();
    const lightness = useLightness();
    const chroma = useChroma();
    const uniform = new Uniforms({ uDivisions: divisions, uLightness: lightness, uChroma: chroma });

    return (
        <GlazeProvider clock={null} pointer={null} view={null} uniforms={uniform}>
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
