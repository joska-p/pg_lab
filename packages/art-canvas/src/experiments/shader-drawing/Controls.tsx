import { Fps } from '@repo/glaze/react/Fps';
import { useClock, useSyncUniforms } from '@repo/glaze/react/hooks';
import { Button } from '@repo/ui/components/Button';
import { Slider } from '@repo/ui/components/Slider';
import { useState, useSyncExternalStore } from 'react';

const DEFAULT_RADIUS = 0.32;
const DEFAULT_AMBIENT = 0.16;
const DEFAULT_SPECULAR_POWER = 28;
const DEFAULT_SPECULAR_STRENGTH = 0.5;
const DEFAULT_DEFORM_AMOUNT = 0.09;
const DEFAULT_DEFORM_FREQ = 5.5;

export function Controls() {
    const [uRadius, setRadius] = useState(DEFAULT_RADIUS);
    const [uAmbiant, setAmbiant] = useState(DEFAULT_AMBIENT);
    const [uSpecularPower, setSpecularPower] = useState(DEFAULT_SPECULAR_POWER);
    const [uSpecularStrength, setSpecularStrength] = useState(DEFAULT_SPECULAR_STRENGTH);
    const [uDeformAmount, setDeformAmount] = useState(DEFAULT_DEFORM_AMOUNT);
    const [uDeformFreq, setDeformFreq] = useState(DEFAULT_DEFORM_FREQ);

    useSyncUniforms({
        uRadius,
        uAmbiant,
        uSpecularPower,
        uSpecularStrength,
        uDeformAmount,
        uDeformFreq,
    });

    const clock = useClock();
    const paused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);

    return (
        <>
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
        </>
    );
}
