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
                {paused ? 'Resume' : 'Pause'}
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
                <strong>Frame pipeline:</strong>{' '}
                <code>render-source → apply-vignette → display</code>
            </p>
            <p>Every pass runs once per frame.</p>
            <p>
                Both offscreen resources are fixed at 512 × 512 pixels with linear filtering. Larger
                canvases upscale the result, while <code>uTargetResolution</code> keeps each
                offscreen pass at its target size.
            </p>
        </>
    );
}
