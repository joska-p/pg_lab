import { Button } from '@repo/ui/components/Button';
import { Checkbox } from '@repo/ui/components/Checkbox';
import { Slider } from '@repo/ui/components/Slider';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { Fps } from '../../react/Fps.tsx';
import { useClock, useEngine, useUniforms } from '../../react/hooks.ts';

export function Controls() {
    const [brushRadius, setBrushRadius] = useState(1.5);
    const [isBrushEraseEnabled, setIsBrushEraseEnabled] = useState(false);
    const [isGridVisible, setIsGridVisible] = useState(false);
    const clock = useClock();
    const engine = useEngine();
    const uniforms = useUniforms();
    const paused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);

    function handleTogglePause(): void {
        clock.togglePause();
    }

    function handleBrushRadiusChange(value: number): void {
        setBrushRadius(value);
        uniforms.set('uBrushRadius', value);
    }

    function handleBrushEraseChange(isEnabled: boolean): void {
        setIsBrushEraseEnabled(isEnabled);
        uniforms.set('uBrushErase', isEnabled ? 1 : 0);
    }

    function handleGridVisibilityChange(isVisible: boolean): void {
        setIsGridVisible(isVisible);
        uniforms.set('uShowGrid', isVisible ? 1 : 0);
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
                onValueChange={handleBrushRadiusChange}
            />
            <Checkbox
                label="Erase brush"
                color="aqua"
                checked={isBrushEraseEnabled}
                onCheckedChange={handleBrushEraseChange}
            />
            <Checkbox
                label="Show grid"
                color="aqua"
                checked={isGridVisible}
                onCheckedChange={handleGridVisibilityChange}
            />
            <Fps style={{ alignSelf: 'center', opacity: 0.85 }} />
        </>
    );
}
