import { GpuCanvas } from '@repo/surface/react/GpuCanvas';

import spiraleFragment from './spiraleFragment.glsl?raw';
import { clock, useGap } from './store';

function Spirale() {
    const gap = useGap();

    return (
        <GpuCanvas
            fragmentShader={spiraleFragment}
            clock={clock}
            uniforms={() => ({
                u_gap: gap,
            })}
        />
    );
}

export { Spirale };
