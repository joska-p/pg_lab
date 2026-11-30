import { Clock } from '@repo/surface/core/Clock';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import { Controls } from './components/Controls';
import { Scene } from './components/Scene';

export function Experiment() {
    // Randomart starts paused by experiment choice, scoped to this experiment instance.
    const [clock] = useState(() => new Clock({ isPlaying: false }));

    return (
        <ExperimentLayout stageLabel="randomart" panel={<Controls clock={clock} />}>
            <Scene clock={clock} />
        </ExperimentLayout>
    );
}
