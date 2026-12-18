import { Fps } from '@repo/glaze/react/Fps';
import { useClock, useSyncUniforms } from '@repo/glaze/react/hooks';
import { Button } from '@repo/ui/components/Button';
import { RadioGroup } from '@repo/ui/components/RadioGroup';
import { Slider } from '@repo/ui/components/Slider';
import { useState, useSyncExternalStore } from 'react';

import { DEFAULT_PATTERN_ID, getPatternIndex, patternOptions } from './patterns';
import type { PatternId } from './patterns';

export function Controls() {
    const [pattern, setPattern] = useState<PatternId>(DEFAULT_PATTERN_ID);
    const [depth, setDepth] = useState(0.6);
    const [frequency, setFrequency] = useState(3);
    const [twist, setTwist] = useState(0.6);
    const [anisotropy, setAnisotropy] = useState(0.5);
    const [flinque, setFlinque] = useState(0.35);
    const [enamelHue, setEnamelHue] = useState(0.6);

    useSyncUniforms({
        uPattern: getPatternIndex(pattern),
        uDepth: depth,
        uFrequency: frequency,
        uTwist: twist,
        uAnisotropy: anisotropy,
        uFlinque: flinque,
        uEnamelHue: enamelHue,
    });

    const clock = useClock();
    const paused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);

    return (
        <>
            <RadioGroup<PatternId>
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
        </>
    );
}
