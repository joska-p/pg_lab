import { Segmented } from '@repo/ui/components/Segmented';
import { Slider } from '@repo/ui/components/Slider';

import { effectPresetOptions } from './effects';
import { setEmitterEffect, setWind, useWind } from './store';

export function Controls() {
    const wind = useWind();

    return (
        <>
            <Segmented
                label="Effet"
                options={effectPresetOptions}
                onValueChange={setEmitterEffect}
            />
            <Slider
                label="Vent"
                value={wind}
                onValueChange={setWind}
                min={-300}
                max={300}
                step={1}
            />
        </>
    );
}
