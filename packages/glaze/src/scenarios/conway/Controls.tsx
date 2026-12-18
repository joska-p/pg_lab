import { Button } from '@repo/ui/components/Button';
import { Checkbox } from '@repo/ui/components/Checkbox';
import { Slider } from '@repo/ui/components/Slider';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { Fps } from '../../react/Fps.tsx';
import { useClock, useEngine, useSyncUniforms } from '../../react/hooks.ts';

export function Controls() {
    const [brushRadius, setBrushRadius] = useState(1.5);
    const [isBrushEraseEnabled, setIsBrushEraseEnabled] = useState(false);
    const [isGridVisible, setIsGridVisible] = useState(false);
    const clock = useClock();
    const engine = useEngine();
    const paused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);

    useSyncUniforms({
        uBrushRadius: brushRadius,
        uBrushErase: isBrushEraseEnabled ? 1 : 0,
        uShowGrid: isGridVisible ? 1 : 0,
    });

    function handleTogglePause(): void {
        clock.togglePause();
    }

    function handleReseed(): void {
        engine?.resetPipeline();
    }

    useEffect(() => {
        clock.pause();
    }, [clock]);

    return (
        <>
            <Button color="aurora" onClick={handleTogglePause}>
                {paused ? 'Resume' : 'Pause'}
            </Button>
            <Button color="aqua" onClick={() => clock.step()}>
                Step
            </Button>
            <Button color="amber" onClick={handleReseed}>
                Reseed
            </Button>
            <Slider
                label="Brush radius"
                min={0.1}
                max={10}
                step={0.1}
                value={brushRadius}
                onValueChange={setBrushRadius}
            />
            <Checkbox
                label="Erase brush"
                color="aqua"
                checked={isBrushEraseEnabled}
                onCheckedChange={setIsBrushEraseEnabled}
            />
            <Checkbox
                label="Show grid"
                color="aqua"
                checked={isGridVisible}
                onCheckedChange={setIsGridVisible}
            />
            <Fps style={{ alignSelf: 'center', opacity: 0.85 }} />
        </>
    );
}
