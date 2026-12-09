import { Fps } from '@repo/glaze/react/Fps';
import { useClock } from '@repo/glaze/react/hooks';
import { Button } from '@repo/ui/components/Button';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { RadioGroup } from '@repo/ui/components/RadioGroup';
import { Slider } from '@repo/ui/components/Slider';
import { useSyncExternalStore } from 'react';

import { SelectExperiment } from '../../components/SelectExperiment';
import { patternOptions } from './patterns';
import {
    setAnisotropy,
    setDepth,
    setEnamelHue,
    setFlinque,
    setFrequency,
    setPattern,
    setTwist,
    useAnisotropy,
    useDepth,
    useEnamelHue,
    useFlinque,
    useFrequency,
    usePattern,
    useTwist,
} from './store';

export function Controls() {
    const pattern = usePattern();
    const depth = useDepth();
    const frequency = useFrequency();
    const twist = useTwist();
    const anisotropy = useAnisotropy();
    const flinque = useFlinque();
    const enamelHue = useEnamelHue();

    const clock = useClock();
    const paused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);

    return (
        <ControlPanel>
            <SelectExperiment />
            <RadioGroup
                label="Motif"
                options={patternOptions}
                value={pattern}
                onValueChange={setPattern}
            />
            <Slider
                label="Profondeur"
                value={depth}
                onValueChange={setDepth}
                min={0}
                max={1}
                step={0.01}
            />
            <Slider
                label="Fréquence"
                value={frequency}
                onValueChange={setFrequency}
                min={0.5}
                max={8}
                step={0.1}
            />
            <Slider
                label="Torsion"
                value={twist}
                onValueChange={setTwist}
                min={0}
                max={2}
                step={0.05}
            />
            <Slider
                label="Anisotropie"
                value={anisotropy}
                onValueChange={setAnisotropy}
                min={0}
                max={1}
                step={0.01}
            />
            <Slider
                label="Émail flinqué"
                value={flinque}
                onValueChange={setFlinque}
                min={0}
                max={1}
                step={0.01}
            />
            <Slider
                label="Teinte émail"
                value={enamelHue}
                onValueChange={setEnamelHue}
                min={0}
                max={1}
                step={0.01}
            />
            <Button color="aurora" onClick={() => clock.togglePause()}>
                {paused ? 'Reprendre' : 'Pause'}
            </Button>
            <Fps />
        </ControlPanel>
    );
}
