import { useNumberUniform, usePointer, useUniforms } from '@repo/glaze/react/hooks';
import { Slider } from '@repo/ui/components/Slider';
import { useSyncExternalStore } from 'react';

export function Controls() {
    const uniforms = useUniforms();
    const divisions = useNumberUniform('uDivisions');
    const chroma = useNumberUniform('uChroma');
    const lightness = useNumberUniform('uLightness');

    const pointer = usePointer();
    const pointerPosition = useSyncExternalStore(pointer.subscribe, () => pointer.position);

    return (
        <>
            <Slider
                label="Divisions"
                value={divisions}
                onValueChange={(value) => uniforms.set('uDivisions', value)}
                min={1}
                max={100}
                step={1}
            />
            <Slider
                label="Chroma"
                value={chroma}
                onValueChange={(value) => uniforms.set('uChroma', value)}
                min={0}
                max={0.4}
                step={0.01}
            />
            <Slider
                label="Lightness"
                value={lightness}
                onValueChange={(value) => uniforms.set('uLightness', value)}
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
