import { Fps } from '@repo/glaze/react/Fps';
import { useClock, useSyncUniforms } from '@repo/glaze/react/hooks';
import { Button } from '@repo/ui/components/Button';
import { Slider } from '@repo/ui/components/Slider';
import { useEffect, useState, useSyncExternalStore } from 'react';

export function Controls() {
    const [gap, setGap] = useState(0.05);
    const clock = useClock();
    const paused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);

    useSyncUniforms({ uGap: gap });

    useEffect(() => {
        clock.pause();
    }, [clock]);

    return (
        <>
            <Slider
                label="Gap"
                value={gap}
                onValueChange={setGap}
                min={0.01}
                max={0.5}
                step={0.01}
            />
            <Button color="aurora" onClick={() => clock.togglePause()}>
                {paused ? 'Reprendre' : 'Pause'}
            </Button>
            <Fps />
        </>
    );
}
