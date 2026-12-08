import { Fps } from '@repo/glaze/react/Fps';
import { useClock } from '@repo/glaze/react/hooks';
import { Button } from '@repo/ui/components/Button';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { useSyncExternalStore } from 'react';

import { SelectExperiment } from '../../components/SelectExperiment';

export function Controls() {
    const clock = useClock();
    const paused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);

    return (
        <ControlPanel>
            <SelectExperiment />
            <Button color="aurora" onClick={() => clock.togglePause()}>
                {paused ? 'Reprendre' : 'Pause'}
            </Button>
            <Fps />
        </ControlPanel>
    );
}
