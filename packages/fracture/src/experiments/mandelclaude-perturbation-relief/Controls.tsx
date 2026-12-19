import { Fps } from '@repo/glaze/react/Fps';
import { useSyncUniforms, useView } from '@repo/glaze/react/hooks';
import { Button } from '@repo/ui/components/Button';
import { RadioGroup } from '@repo/ui/components/RadioGroup';
import { Readout } from '@repo/ui/components/Readout';
import { useState, useSyncExternalStore } from 'react';

import { DEFAULT_HEIGHT_MODE_ID, getHeightModeIndex, heightModeOptions } from './heightModes.ts';
import type { HeightModeId } from './heightModes.ts';

export interface ControlsProps {
    readonly onResetView: () => void;
}

export function Controls({ onResetView }: ControlsProps) {
    const view = useView();
    const zoomLevel = useSyncExternalStore(view.subscribe, () => view.zoom);
    const [heightMode, setHeightMode] = useState<HeightModeId>(DEFAULT_HEIGHT_MODE_ID);

    useSyncUniforms({ uHeightMode: getHeightModeIndex(heightMode) });

    return (
        <>
            <Button color="orange" onClick={onResetView}>
                Réinitialiser la vue
            </Button>
            <RadioGroup<HeightModeId>
                label="Relief"
                color="amber"
                options={heightModeOptions}
                value={heightMode}
                onValueChange={setHeightMode}
            />
            <Readout label="zoom level" value={zoomLevel.toExponential(2)} color="aqua" />
            <Fps />
        </>
    );
}
