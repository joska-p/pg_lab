import { usePointer, useSyncUniforms } from '@repo/glaze/react/hooks';
import { Slider } from '@repo/ui/components/Slider';
import { useState, useSyncExternalStore } from 'react';

export function Controls() {
    const [divisions, setDivision] = useState(5);
    const [lightness, setLightness] = useState(0.7);
    const [chroma, setChroma] = useState(0.15);

    useSyncUniforms({
        uDivisions: divisions,
        uLightness: lightness,
        uChroma: chroma,
    });

    const pointer = usePointer();
    const pointerPosition = useSyncExternalStore(pointer.subscribe, () => pointer.position);

    return (
        <>
            <Slider
                label="Divisions"
                value={divisions}
                onValueChange={setDivision}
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
