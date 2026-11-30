import type { Clock } from '@repo/surface/core/Clock';
import { useClock } from '@repo/surface/react/useClock';
import { Button } from '@repo/ui/components/Button';
import { Grid } from '@repo/ui/components/Grid';

import { useIsAnimated } from '../../stores/artworkStore';

interface PlaybackControlsProps {
    readonly clock: Clock;
}

/** Toy-level animation actions: play/pause the clock and reset it to the start. */
export function PlaybackControls({ clock }: PlaybackControlsProps) {
    const isAnimated = useIsAnimated();
    useClock(clock);

    return (
        <Grid columns="2" gap="2">
            <Button
                title="play/pause the animation"
                color="aurora"
                onClick={() => clock.togglePlay()}
                disabled={!isAnimated}
            >
                {clock.isPlaying ? 'Pause' : 'Play'}
            </Button>
            <Button
                title="reset the animation clock"
                onClick={() => clock.reset()}
                disabled={!isAnimated}
            >
                Reset
            </Button>
        </Grid>
    );
}
