import { NumberField } from '@repo/ui/components/NumberField';

import { setDrag, setEmitRate, setGravity, useDrag, useEmitRate, useGravity } from './store';

export function Controls() {
    const emitRate = useEmitRate();
    const gravity = useGravity();
    const drag = useDrag();

    return (
        <>
            <NumberField value={emitRate} onValueChange={setEmitRate} label="emit rate" />
            <NumberField value={gravity} onValueChange={setGravity} label="gravity" />
            <NumberField value={drag} onValueChange={setDrag} label="drag" />
        </>
    );
}
