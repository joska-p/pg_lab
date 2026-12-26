import { Segmented } from '@repo/ui/components/Segmented';
import { Slider } from '@repo/ui/components/Slider';

import { effectPresetOptions } from './effects';
import {
    rendererOptions,
    setEmitterEffect,
    setRenderer,
    setWind,
    useRenderer,
    useWind,
} from './store';

export function Controls() {
    const wind = useWind();
    const renderer = useRenderer();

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
            <Segmented
                label="Rendu"
                options={rendererOptions}
                value={renderer}
                onValueChange={setRenderer}
            />
        </>
    );
}
