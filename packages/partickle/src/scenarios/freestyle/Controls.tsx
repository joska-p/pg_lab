import { Segmented } from '@repo/ui/components/Segmented';

import { presetOptions } from './presets';
import { setPresetId } from './store';

export function Controls() {
    return <Segmented label="Preset" options={presetOptions} onValueChange={setPresetId} />;
}
