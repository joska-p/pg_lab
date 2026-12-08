import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';

import { Controls } from './components/Controls';
import { Scene } from './components/Scene';

export function Experiment() {
    return (
        <ExperimentLayout
            stageLabel="oeis-signal"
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
