import { NumberField } from '@repo/ui/components/NumberField';

import { setBallPosition, setBallSize, useBallPosition, useBallSize } from './store';

export function Commands() {
    const ballPosition = useBallPosition();
    const ballSize = useBallSize();

    const handleChangeBallPasitionX = (value: number) => {
        setBallPosition({ ...ballPosition, x: value });
    };

    const handleChangeBallPasitionY = (value: number) => {
        setBallPosition({ ...ballPosition, y: value });
    };

    const handleChangeBallWidth = (value: number) => {
        setBallSize({ ...ballSize, width: value });
    };

    const handleChangeBallHeight = (value: number) => {
        setBallSize({ ...ballSize, height: value });
    };

    return (
        <>
            <NumberField
                value={ballPosition.x}
                onValueChange={handleChangeBallPasitionX}
                label="Ball position X"
            />

            <NumberField
                value={ballPosition.y}
                onValueChange={handleChangeBallPasitionY}
                label="Ball position Y"
            />

            <NumberField
                value={ballSize.width}
                onValueChange={handleChangeBallWidth}
                label="Ball width"
            />

            <NumberField
                value={ballSize.height}
                onValueChange={handleChangeBallHeight}
                label="Ball height"
            />
        </>
    );
}
