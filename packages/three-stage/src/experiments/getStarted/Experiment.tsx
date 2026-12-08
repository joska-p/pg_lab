import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';

import { Controls } from './Controls';
import { Scene } from './Scene';

export function Experiment() {
    return (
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
    );
}
