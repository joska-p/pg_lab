import { Fps } from '@repo/glaze/react/Fps';
import { useView } from '@repo/glaze/react/hooks';
import { Button } from '@repo/ui/components/Button';
import { Readout } from '@repo/ui/components/Readout';
import { Segmented } from '@repo/ui/components/Segmented';
import { Slider } from '@repo/ui/components/Slider';
import { useSyncExternalStore } from 'react';

import {
    useIterBase,
    setIterBase,
    useIterBaseOctave,
    setIterBaseOctave,
    useAA,
    setAA,
    useBailout,
    setBailout,
    useColorDensity,
    setColorDensity,
    usePhase,
    setPhase,
    useEdgeWidth,
    setEdgeWidth,
    useEdgeGamma,
    setEdgeGamma,
} from './store';

const AA_OPTIONS = [
    { label: '1x', value: '1' },
    { label: '2x', value: '2' },
    { label: '3x', value: '3' },
    { label: '4x', value: '4' },
];

export function Controls() {
    const view = useView();
    const uIterBase = useIterBase();
    const uIterBaseOctave = useIterBaseOctave();
    const uAA = useAA();
    const uBailout = useBailout();
    const uColorDensity = useColorDensity();
    const uPhase = usePhase();
    const uEdgeWidth = useEdgeWidth();
    const uEdgeGama = useEdgeGamma();

    const zoomLevel = useSyncExternalStore(view.subscribe, () => view.zoom);

    function handleResetView(): void {
        view.reset();
    }

    return (
        <>
            <Button color="orange" onClick={handleResetView}>
                Réinitialiser la vue
            </Button>
            <Readout label="zoom level" value={zoomLevel.toExponential(2)} />
            <Fps />
            <Slider
                label="uIterBase"
                title="Nombre d'itérations de base (au zoom 1)"
                min={20}
                max={1000}
                step={10}
                value={uIterBase}
                onValueChange={setIterBase}
            />
            <Slider
                label="uIterPerOctave"
                title="Nombre d'itérations supplémentaires quand le zoom double"
                min={0}
                max={150}
                step={5}
                value={uIterBaseOctave}
                onValueChange={setIterBaseOctave}
            />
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
                value={uEdgeGama}
                onValueChange={setEdgeGamma}
            />
        </>
    );
}
