import { ColorField } from '@repo/ui/components/ColorField';
import { Grid } from '@repo/ui/components/Grid';
import { NumberField } from '@repo/ui/components/NumberField';

import {
    setBackgroundColor,
    setDrag,
    setEmitRate,
    setGravity,
    useBackgroundColor,
    useDrag,
    useEmitRate,
    useGravity,
} from './store';

export function Controls() {
    const emitRate = useEmitRate();
    const gravity = useGravity();
    const drag = useDrag();
    const backgroundColor = useBackgroundColor();

    return (
        <>
            <Grid>
                <NumberField value={emitRate} onValueChange={setEmitRate} label="emit rate" />
                <NumberField value={gravity} onValueChange={setGravity} label="gravity" />
                <NumberField value={drag} onValueChange={setDrag} label="drag" />
            </Grid>
            <ColorField
                value={backgroundColor}
                onValueChange={setBackgroundColor}
                label="background"
            />
        </>
    );
}
