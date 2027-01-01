import { Segmented } from '@repo/ui/components/Segmented';
import { Slider } from '@repo/ui/components/Slider';

import { ENGINE_OPTIONS } from '../engineOptions';
import { presetOptions } from './presets';
import {
    rendererOptions,
    setEngine,
    setFlow,
    setPointer,
    setPresetId,
    setRenderer,
    setTrail,
    setVortex,
    setWind,
    useEngine,
    useFlow,
    usePointer,
    useRenderer,
    useTrail,
    useVortex,
    useWind,
} from './store';

export function Controls() {
    const wind = useWind();
    const vortex = useVortex();
    const flow = useFlow();
    const pointer = usePointer();
    const trail = useTrail();
    const engine = useEngine();
    const renderer = useRenderer();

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
            <Slider
                label="Traînée"
                value={trail}
                onValueChange={setTrail}
                min={0}
                max={2}
                step={0.05}
            />
            <Segmented
                label="Moteur"
                options={ENGINE_OPTIONS}
                value={engine}
                onValueChange={setEngine}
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
