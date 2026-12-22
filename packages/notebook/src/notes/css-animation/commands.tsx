import { Slider } from '@repo/ui/components/Slider';

import { setBallPosition, setBallRadius, useBallPosition, useBallRadius } from './store';

export function Commands() {
    const ballPosition = useBallPosition();
    const ballRadius = useBallRadius();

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
        </>
    );
}
