import { Fps } from '@repo/glaze/react/Fps';
import { useView } from '@repo/glaze/react/hooks';
import { Button } from '@repo/ui/components/Button';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { Readout } from '@repo/ui/components/Readout';
import { useSyncExternalStore } from 'react';

import { SelectExperiment } from '../../components/SelectExperiment';

export interface ControlsProps {
    readonly onResetView: () => void;
}

export function Controls({ onResetView }: ControlsProps) {
    const view = useView();
    const zoomLevel = useSyncExternalStore(view.subscribe, () => view.zoom);

    return (
        <ControlPanel>
            <SelectExperiment />
            <Button color="orange" onClick={onResetView}>
                Réinitialiser la vue
            </Button>
            <Readout label="zoom level" value={zoomLevel.toExponential(2)} color="aqua" />
            <Fps />
        </ControlPanel>
    );
}
