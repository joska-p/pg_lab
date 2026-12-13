import { usePointer } from '@repo/glaze/react/hooks';
import { Slider } from '@repo/ui/components/Slider';
import { useSyncExternalStore } from 'react';

import {
    setChroma,
    setDivisions,
    setLightness,
    useChroma,
    useDivisions,
    useLightness,
} from './store';

export function Controls() {
    const divisions = useDivisions();
    const chroma = useChroma();
    const lightness = useLightness();

    const pointer = usePointer();
    const pointerPosition = useSyncExternalStore(pointer.subscribe, () => pointer.position);

    return (
        <>
            <Slider
                label="Divisions"
                value={divisions}
                onValueChange={setDivisions}
                min={1}
                max={100}
                step={1}
            />
            <Slider
                label="Chroma"
                value={chroma}
                onValueChange={setChroma}
                min={0}
                max={0.4}
                step={0.01}
            />
            <Slider
                label="Lightness"
                value={lightness}
                onValueChange={setLightness}
                min={0}
                max={1}
                step={0.1}
            />
            <p>
                Pointer position (client px): x = {pointerPosition.x} , y = {pointerPosition.y}
            </p>
        </>
    );
}
