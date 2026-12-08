import { Clock } from '@repo/glaze/core/time/Clock';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import { Controls } from './components/Controls';
import { Scene } from './components/Scene';

export function Experiment() {
    // The randomart experiment begins paused, and this setting only applies to this experiment.
    const [clock] = useState(() => new Clock({ paused: true }));

    return (
        <GlazeProvider clock={clock}>
            <ExperimentLayout stageLabel="randomart" panel={<Controls />}>
                <Scene />
            </ExperimentLayout>
        </GlazeProvider>
    );
}
