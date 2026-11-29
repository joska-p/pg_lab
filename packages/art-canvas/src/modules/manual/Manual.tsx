import { GpuView } from '@repo/surface/react/GpuView';

import { deriveManualRenderKey, getManualUniforms, manual } from './manual';
import { useChroma, useDivisions, useLightness } from './store';

function Manual() {
    const divisions = useDivisions();
    const lightness = useLightness();
    const chroma = useChroma();

    return (
        <GpuView
            fragmentShader={manual.fragmentShader}
            uniforms={() => getManualUniforms(divisions, lightness, chroma)}
            renderKey={deriveManualRenderKey(divisions, lightness, chroma)}
        />
    );
}

export { Manual };
