import { Button } from '@repo/ui/components/Button';
import { Checkbox } from '@repo/ui/components/Checkbox';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { Slider } from '@repo/ui/components/Slider';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { Fps } from '../../react/Fps.tsx';
import { useClock, useEngine, useUniforms } from '../../react/hooks.ts';

export function Controls() {
    const [brushRadius, setBrushRadius] = useState(1.5);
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

    function handleGridVisibilityChange(isVisible: boolean): void {
        setIsGridVisible(isVisible);
        uniforms.set('uShowGrid', isVisible ? 1 : 0);
    }

    function handleReset(): void {
        engine?.reset();
    }

    useEffect(() => {
        clock.pause();
    }, [clock]);

    return (
        <ControlPanel>
            <Button color="aurora" onClick={handleTogglePause}>
                {paused ? 'Reprendre' : 'Pause'}
            </Button>
            <Button color="aqua" onClick={() => clock.step()}>
                Step
            </Button>
            <Button color="amber" onClick={handleReset}>
                Reset
            </Button>
            <Slider
                label="pinceau"
                min={0.1}
                max={10}
                step={0.1}
                value={brushRadius}
                onValueChange={handleBrushRadiusChange}
            />
            <Checkbox
                label="grille"
                color="aqua"
                checked={isGridVisible}
                onCheckedChange={handleGridVisibilityChange}
            />
            <Fps style={{ alignSelf: 'center', opacity: 0.85 }} />
        </ControlPanel>
    );
}
