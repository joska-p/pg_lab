import { Clock } from '@repo/glaze/core/time/Clock';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import type { ExperimentProps } from '../types';
import { Controls } from './Controls';
import { Scene } from './Scene';

export function Experiment({ selector }: ExperimentProps) {
    const [clock] = useState(() => new Clock());

    return (
        <GlazeProvider clock={clock} pointer={null} view={null}>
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
        </GlazeProvider>
    );
}
