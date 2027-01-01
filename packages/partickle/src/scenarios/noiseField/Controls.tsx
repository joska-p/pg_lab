import { Checkbox } from '@repo/ui/components/Checkbox';
import { Segmented } from '@repo/ui/components/Segmented';
import { Slider } from '@repo/ui/components/Slider';
import { Text } from '@repo/ui/components/Text';

import { ENGINE_OPTIONS } from '../engineOptions';
import {
    setBurstSize,
    setDrag,
    setEngine,
    setNoiseScale,
    setNoiseSpeed,
    setShowField,
    setStrength,
    useBurstSize,
    useDrag,
    useEngine,
    useNoiseScale,
    useNoiseSpeed,
    useShowField,
    useStrength,
} from './store';

export function Controls() {
    const noiseScale = useNoiseScale();
    const noiseSpeed = useNoiseSpeed();
    const strength = useStrength();
    const drag = useDrag();
    const burstSize = useBurstSize();
    const showField = useShowField();
    const engine = useEngine();

    return (
        <>
            <Text variant="muted">
                Cliquez dans la scène pour injecter des particules sous le pointeur.
            </Text>
            <Slider
                direction="vertical"
                label="Échelle du bruit"
                value={noiseScale}
                onValueChange={setNoiseScale}
                min={0.001}
                max={0.012}
                step={0.0005}
            />
            <Slider
                direction="vertical"
                label="Vitesse du bruit"
                value={noiseSpeed}
                onValueChange={setNoiseSpeed}
                min={0}
                max={0.8}
                step={0.02}
            />
            <Slider
                direction="vertical"
                label="Force du champ"
                value={strength}
                onValueChange={setStrength}
                min={0}
                max={1600}
                step={20}
            />
            <Slider
                direction="vertical"
                label="Frottement"
                value={drag}
                onValueChange={setDrag}
                min={0}
                max={3}
                step={0.05}
            />
            <Slider
                direction="vertical"
                label="Particules par clic"
                value={burstSize}
                onValueChange={setBurstSize}
                min={5}
                max={250}
                step={5}
            />
            <Checkbox
                label="Afficher le champ"
                checked={showField}
                onCheckedChange={setShowField}
            />
            <Segmented
                label="Moteur"
                options={ENGINE_OPTIONS}
                value={engine}
                onValueChange={setEngine}
            />
        </>
    );
}
