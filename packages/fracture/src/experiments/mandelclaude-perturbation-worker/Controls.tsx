import { Fps } from '@repo/glaze/react/Fps';
import { useSyncUniforms, useView } from '@repo/glaze/react/hooks';
import { Button } from '@repo/ui/components/Button';
import { Readout } from '@repo/ui/components/Readout';
import { Segmented } from '@repo/ui/components/Segmented';
import { Slider } from '@repo/ui/components/Slider';
import { useState, useSyncExternalStore } from 'react';

import {
    AA_OPTIONS,
    DEFAULT_AA,
    DEFAULT_BAILOUT,
    DEFAULT_COLOR_DENSITY,
    DEFAULT_EDGE_GAMMA,
    DEFAULT_EDGE_WIDTH,
    DEFAULT_PHASE,
} from './defaults.ts';
import type { Phase } from './defaults.ts';

export interface ControlsProps {
    readonly onResetView: () => void;
}

export function Controls({ onResetView }: ControlsProps) {
    const view = useView();
    const [uAA, setAA] = useState(DEFAULT_AA);
    const [uBailout, setBailout] = useState(DEFAULT_BAILOUT);
    const [uColorDensity, setColorDensity] = useState(DEFAULT_COLOR_DENSITY);
    const [uPhase, setPhase] = useState<Phase>(DEFAULT_PHASE);
    const [uEdgeWidth, setEdgeWidth] = useState(DEFAULT_EDGE_WIDTH);
    const [uEdgeGamma, setEdgeGamma] = useState(DEFAULT_EDGE_GAMMA);

    useSyncUniforms({
        uAA,
        uBailout,
        uColorDensity,
        uPhase,
        uEdgeWidth,
        uEdgeGamma,
    });

    const zoomLevel = useSyncExternalStore(view.subscribe, () => view.zoom);

    return (
        <>
            <Button color="orange" onClick={onResetView}>
                Réinitialiser la vue
            </Button>
            <Readout label="zoom level" value={zoomLevel.toExponential(2)} color="aqua" />
            <Fps />
            <Segmented
                color="aqua"
                label="uAA"
                value={String(uAA)}
                onValueChange={(value) => setAA(Number(value))}
                options={AA_OPTIONS}
            />
            <Slider
                title="used to determine when to stop iterating"
                label="uBailout"
                min={2}
                max={20}
                step={1}
                value={uBailout}
                onValueChange={setBailout}
            />
            <Slider
                label="uColorDensity"
                min={0.1}
                max={10}
                step={0.1}
                value={uColorDensity}
                onValueChange={setColorDensity}
            />
            <Slider
                label="uPhase R"
                min={0}
                max={6.28}
                step={0.01}
                value={uPhase[0]}
                onValueChange={(v) => setPhase([v, uPhase[1], uPhase[2]])}
            />
            <Slider
                label="uPhase V"
                min={0}
                max={6.28}
                step={0.01}
                value={uPhase[1]}
                onValueChange={(v) => setPhase([uPhase[0], v, uPhase[2]])}
            />
            <Slider
                label="uPhase B"
                min={0}
                max={6.28}
                step={0.01}
                value={uPhase[2]}
                onValueChange={(v) => setPhase([uPhase[0], uPhase[1], v])}
            />
            <Slider
                label="uEdgeWidth"
                min={0.1}
                max={4}
                step={0.05}
                value={uEdgeWidth}
                onValueChange={setEdgeWidth}
            />
            <Slider
                label="uEdgeGamma"
                min={0.1}
                max={2}
                step={0.05}
                value={uEdgeGamma}
                onValueChange={setEdgeGamma}
            />
        </>
    );
}
