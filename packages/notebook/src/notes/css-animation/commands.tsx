import { NumberField } from '@repo/ui/components/NumberField';
import { Slider } from '@repo/ui/components/Slider';

import {
    setBallPosition,
    setBallRadius,
    setHorizontalSpeed,
    setRebondSpeed,
    useBallPosition,
    useBallRadius,
    useHorizontalSpeed,
    useRebondSpeed,
} from './store';

export function Commands() {
    const ballPosition = useBallPosition();
    const ballRadius = useBallRadius();
    const rebondSpeed = useRebondSpeed();
    const horizontalSpeed = useHorizontalSpeed();

    const handleChangeBallPasitionX = (value: number) => {
        setBallPosition({
            ...ballPosition,
            x: value,
        });
    };

    const handleChangeBallPasitionY = (value: number) => {
        setBallPosition({ ...ballPosition, y: value });
    };

    return (
        <>
            <Slider
                value={ballPosition.x}
                onValueChange={handleChangeBallPasitionX}
                label="Ball position X"
                min={0}
                max={100}
                step={1}
            />

            <Slider
                value={ballPosition.y}
                onValueChange={handleChangeBallPasitionY}
                label="Ball position Y"
                min={0}
                max={100}
                step={1}
            />

            <Slider
                value={ballRadius}
                onValueChange={setBallRadius}
                label="Ball radius"
                min={0}
                max={100}
                step={1}
            />

            <NumberField value={rebondSpeed} onValueChange={setRebondSpeed} label="rebond speed" />
            <NumberField
                value={horizontalSpeed}
                onValueChange={setHorizontalSpeed}
                label="horizontal speed"
            />
        </>
    );
}
