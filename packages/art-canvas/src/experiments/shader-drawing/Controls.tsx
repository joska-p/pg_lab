import { Fps } from '@repo/glaze/react/Fps';
import { useClock } from '@repo/glaze/react/hooks';
import { Button } from '@repo/ui/components/Button';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { Slider } from '@repo/ui/components/Slider';
import { useSyncExternalStore } from 'react';

import { SelectExperiment } from '../../components/SelectExperiment';
import {
    useRadius,
    setRadius,
    useAmbiant,
    setAmbiant,
    useDeFormFreq,
    setDeformAmount,
    useDeformAmount,
    setDeformFreq,
    useSpecularPower,
    setSpecularPower,
    useSpecularStrength,
    setSpecularStrength,
} from './store';

export function Controls() {
    const uRadius = useRadius();
    const uAmbiant = useAmbiant();
    const uSpecularPower = useSpecularPower();
    const uSpecularStrength = useSpecularStrength();
    const uDeformAmount = useDeformAmount();
    const uDeformFreq = useDeFormFreq();

    const clock = useClock();
    const paused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);

    return (
        <ControlPanel>
            <SelectExperiment />
            <Button color="aurora" onClick={() => clock.togglePause()}>
                {paused ? 'Reprendre' : 'Pause'}
            </Button>
            <Slider
                label="radius"
                value={uRadius}
                min={0.01}
                max={1}
                step={0.01}
                onValueChange={setRadius}
            />
            <Slider
                label="ambiant"
                value={uAmbiant}
                min={0.01}
                max={1}
                step={0.01}
                onValueChange={setAmbiant}
            />
            <Slider
                label="specular power"
                value={uSpecularPower}
                min={1}
                max={50}
                step={1}
                onValueChange={setSpecularPower}
            />
            <Slider
                label="specular strength"
                value={uSpecularStrength}
                min={0.01}
                max={1}
                step={0.01}
                onValueChange={setSpecularStrength}
            />
            <Slider
                label="deform amount"
                value={uDeformAmount}
                min={0.01}
                max={1}
                step={0.01}
                onValueChange={setDeformAmount}
            />
            <Slider
                label="deform freq"
                value={uDeformFreq}
                min={0.1}
                max={10}
                step={0.1}
                onValueChange={setDeformFreq}
            />

            <Fps />
        </ControlPanel>
    );
}
