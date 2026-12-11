import { Slider } from '@repo/ui/components/Slider';
import { useState, useSyncExternalStore } from 'react';

import { Fps } from '../../react/Fps.tsx';
import { useClock, useUniforms } from '../../react/hooks.ts';

export function Controls() {
    const [intensity, setIntensity] = useState(1);
    const clock = useClock();
    const uniforms = useUniforms();
    const paused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);

    function handleTogglePause(): void {
        clock.togglePause();
    }

    function handleIntensityChange(value: number): void {
        setIntensity(value);
        uniforms.set('uIntensity', value);
    }

    return (
        <>
            <button type="button" onClick={handleTogglePause}>
                {paused ? 'Reprendre' : 'Pause'}
            </button>
            <button type="button" onClick={() => clock.step()}>
                Step
            </button>
            <Fps style={{ alignSelf: 'center', opacity: 0.85 }} />

            <Slider
                label="Vignette intensity"
                min={0}
                max={1}
                step={0.2}
                value={intensity}
                onValueChange={handleIntensityChange}
            />

            <p>
                <strong>Pipeline déclaratif</strong> : init → vignette → display.
            </p>
            <p>
                {`Chaque passe lit la ressource précédente via \`reads\` et écrit dans la
                    suivante via \`target: { resource }\`. Aucun accès impératif au GPU n'est
                    nécessaire.`}
            </p>
        </>
    );
}
