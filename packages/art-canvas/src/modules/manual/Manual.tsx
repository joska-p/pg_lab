import { GpuView } from '@repo/surface/react/GpuView';

import { getManualUniforms, manual } from './manual';
import { useChroma, useDivisions, useLightness } from './store';

function Manual() {
    const divisions = useDivisions();
    const lightness = useLightness();
    const chroma = useChroma();

    return (
        <GpuView
            fragmentShader={manual.fragmentShader}
            frame={() => ({
                revision: [divisions, lightness, chroma],
                uniforms: () => getManualUniforms(divisions, lightness, chroma),
            })}
        />
    );
}

export { Manual };
