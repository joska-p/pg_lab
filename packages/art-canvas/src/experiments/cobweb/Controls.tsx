import { Fps } from '@repo/glaze/react/Fps';
import { useClock } from '@repo/glaze/react/hooks';
import { Button } from '@repo/ui/components/Button';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { Slider } from '@repo/ui/components/Slider';
import { useEffect, useSyncExternalStore } from 'react';

import { SelectExperiment } from '../../components/SelectExperiment';
import { setGap, useGap } from './store';

export function Controls() {
    const gap = useGap();
    const clock = useClock();
    const paused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);

    useEffect(() => {
        clock.pause();
    }, [clock]);

    return (
        <ControlPanel>
            <SelectExperiment />
            <Slider
                label="Gap"
                value={gap}
                onValueChange={setGap}
                min={0.01}
                max={0.5}
                step={0.01}
            />
            <Button color="aurora" onClick={() => clock.togglePause()}>
                {paused ? 'Reprendre' : 'Pause'}
            </Button>
            <Fps />
        </ControlPanel>
    );
}
