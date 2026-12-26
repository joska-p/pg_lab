import { Segmented } from '@repo/ui/components/Segmented';
import { Slider } from '@repo/ui/components/Slider';

import { effectOptions } from './effects';
import { setEmitterEffect, setWindt, useWind } from './store';

export function Controls() {
    const wind = useWind();

    return (
        <>
            <Segmented label="Effet" options={effectOptions} onValueChange={setEmitterEffect} />
            <Slider
                label="Vent"
                value={wind}
                onValueChange={setWindt}
                min={-300}
                max={300}
                step={1}
            />
        </>
    );
}
