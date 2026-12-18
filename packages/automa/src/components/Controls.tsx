import type { ResourceWrap } from '@repo/glaze/core/pipeline/types';
import { Fps } from '@repo/glaze/react/Fps';
import { useClock, useEngine, useUniforms } from '@repo/glaze/react/hooks';
import { Button } from '@repo/ui/components/Button';
import { Checkbox } from '@repo/ui/components/Checkbox';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { RadioGroup } from '@repo/ui/components/RadioGroup';
import { Slider } from '@repo/ui/components/Slider';
import { useEffect, useState, useSyncExternalStore } from 'react';

import {
    useCellSize,
    setCellSize,
    useEdgeBehaviour,
    setEdgeBehaviour,
} from '../stores/simulationStore';

const EDGES_OPTIONS = [
    { value: 'repeat', label: 'repeat' },
    { value: 'clamp', label: 'clamp' },
] as const satisfies readonly { value: ResourceWrap; label: string }[];

function handleCellSizeChange(size: number): void {
    setCellSize(size);
}

export function Controls() {
    const cellSize = useCellSize();
    const edgeBehaviour = useEdgeBehaviour();
    const [brushRadius, setBrushRadius] = useState(0.5);
    const [isBrushEraseEnabled, setIsBrushEraseEnabled] = useState(false);
    const [isGridVisible, setIsGridVisible] = useState(false);
    const [speed, setSpeed] = useState(8);
    const clock = useClock();
    const engine = useEngine();
    const uniforms = useUniforms();
    const paused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);

    function handleTogglePause(): void {
        clock.togglePause();
    }

    function handleSpeed(value: number): void {
        setSpeed(value);

        if (value >= 1) {
            clock.setTickInterval(1 / value);
        }
    }

    function handleBrushRadiusChange(size: number): void {
        setBrushRadius(size);
        uniforms.set('uBrushRadius', size);
    }

    function handleGridVisibilityChange(isVisible: boolean): void {
        setIsGridVisible(isVisible);
        uniforms.set('uShowGrid', isVisible ? 1 : 0);
    }

    function handleBrushEraseChange(isEnabled: boolean): void {
        setIsBrushEraseEnabled(isEnabled);
        uniforms.set('uBrushErase', isEnabled ? 1 : 0);
    }

    function handleReseed(): void {
        engine?.resetPipeline();
    }

    useEffect(() => {
        clock.pause();
    }, [clock]);

    return (
        <ControlPanel>
            <Slider
                label="speed"
                value={speed}
                onValueChange={handleSpeed}
                min={1}
                max={64}
                step={1}
            />
            <Button color="aurora" onClick={handleTogglePause}>
                {paused ? 'Reprendre' : 'Pause'}
            </Button>
            <Button color="aqua" onClick={() => clock.step()}>
                Step
            </Button>
            <Button color="amber" onClick={handleReseed}>
                Reseed
            </Button>
            <Slider
                label="size"
                min={1}
                max={64}
                step={1}
                value={cellSize}
                onValueChange={handleCellSizeChange}
            />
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
                color="neutral"
                checked={isGridVisible}
                onCheckedChange={handleGridVisibilityChange}
            />
            <Checkbox
                label="Erase brush"
                color="neutral"
                checked={isBrushEraseEnabled}
                onCheckedChange={handleBrushEraseChange}
            />
            <RadioGroup
                label="edges"
                options={EDGES_OPTIONS}
                value={edgeBehaviour}
                onValueChange={setEdgeBehaviour}
            />
            <Fps style={{ alignSelf: 'center', opacity: 0.85 }} />
        </ControlPanel>
    );
}
