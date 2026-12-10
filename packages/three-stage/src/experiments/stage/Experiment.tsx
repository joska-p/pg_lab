import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';

import type { ExperimentProps } from '../types';
import { Controls } from './Controls';
import { Scene } from './Scene';

export function Experiment({ selector }: ExperimentProps) {
    return (
        <ExperimentLayout
            panel={
                <ErrorBoundary showStack={import.meta.env.DEV}>
                    <ControlPanel>
                        {selector}
                        <Controls />
                    </ControlPanel>
                </ErrorBoundary>
            }
        >
            <ErrorBoundary showStack={import.meta.env.DEV}>
                <Scene />
            </ErrorBoundary>
        </ExperimentLayout>
    );
}
