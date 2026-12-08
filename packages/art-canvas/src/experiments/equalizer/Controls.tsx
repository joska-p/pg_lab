import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { Slider } from '@repo/ui/components/Slider';

import { SelectExperiment } from '../../components/SelectExperiment';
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

    return (
        <ControlPanel>
            <SelectExperiment />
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
        </ControlPanel>
    );
}
