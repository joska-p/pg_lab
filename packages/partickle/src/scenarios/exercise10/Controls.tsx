import { Segmented } from '@repo/ui/components/Segmented';
import { Slider } from '@repo/ui/components/Slider';

import { presetOptions } from './presets';
import {
    setPresetId,
    setFlow,
    setPointer,
    setVortex,
    setWind,
    useFlow,
    usePointer,
    useVortex,
    useWind,
} from './store';

export function Controls() {
    const wind = useWind();
    const vortex = useVortex();
    const flow = useFlow();
    const pointer = usePointer();

    return (
        <>
            <Segmented label="Preset" options={presetOptions} onValueChange={setPresetId} />
            <Slider
                label="Vent"
                value={wind}
                onValueChange={setWind}
                min={-300}
                max={300}
                step={1}
            />
            <Slider
                label="Tourbillon"
                value={vortex}
                onValueChange={setVortex}
                min={-900}
                max={900}
                step={10}
            />
            <Slider
                label="Flux"
                value={flow}
                onValueChange={setFlow}
                min={-900}
                max={900}
                step={10}
            />
            <Slider
                label="Curseur"
                value={pointer}
                onValueChange={setPointer}
                min={-1200}
                max={1200}
                step={10}
            />
        </>
    );
}
