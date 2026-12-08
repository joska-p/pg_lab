import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';

import { Controls } from './components/layout/Controls';
import { Scene } from './components/layout/Scene';

export function Experiment() {
    return (
        <ExperimentLayout
            stageLabel="pixel-manipulator"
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
    );
}
