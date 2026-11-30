import type { Clock } from '@repo/surface/core/Clock';
import { Grid } from '@repo/ui/components/Grid';

import { ArtworkActions } from './ArtworkActions';
import { PlaybackControls } from './PlaybackControls';

interface PrimaryActionsProps {
    readonly clock: Clock;
}

/** Toy-level controls: the actions a visitor reaches for first. */
export function PrimaryActions({ clock }: PrimaryActionsProps) {
    return (
        <Grid columns="1" gap="2">
            <PlaybackControls clock={clock} />
            <ArtworkActions clock={clock} />
        </Grid>
    );
}
