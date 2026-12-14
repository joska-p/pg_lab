import { useClock, useEngine } from '@repo/glaze/react/hooks';
import { Button } from '@repo/ui/components/Button';
import { Grid } from '@repo/ui/components/Grid';
import { useSyncExternalStore } from 'react';

import { useIsAnimated } from '../../stores/artworkStore';

/** Toy-level animation actions: play/pause the clock and reset it to the start. */
export function PlaybackControls() {
    const isAnimated = useIsAnimated();
    const clock = useClock();
    const engine = useEngine();
    const isPaused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);

    return (
        <Grid columns="2" gap="2">
            <Button
                title="play/pause the animation"
                color="aurora"
                onClick={() => clock.togglePause()}
                disabled={!isAnimated}
            >
                {isPaused ? 'Play' : 'Pause'}
            </Button>
            <Button
                title="reset the animation clock"
                onClick={() => {
                    clock.reset();
                    engine?.invalidate();
                }}
                disabled={!isAnimated}
            >
                Reset
            </Button>
        </Grid>
    );
}
