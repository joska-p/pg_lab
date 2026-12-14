import { useState } from 'react';

import type { PipelineDescription } from '../../core/pipeline/types.ts';
import { wrapShadertoyFragment } from '../../core/shadertoy/wrap.ts';
import { GlazeCanvas } from '../../react/GlazeCanvas.tsx';

export const DEFAULT_FRAGMENT_SHADER = `
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec3 color = 0.5 + 0.5 * cos(iTime + uv.xyx + vec3(0.0, 2.0, 4.0));
    fragColor = vec4(color, 1.0);
}
`;

const SHADERTOY_PIPELINE: PipelineDescription = {
    passes: [
        {
            id: 'shadertoy-main',
            cadence: 'frame',
            fragmentShader: wrapShadertoyFragment(DEFAULT_FRAGMENT_SHADER),
            target: 'screen',
        },
    ],
};

export function Scene() {
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    return (
        <>
            <GlazeCanvas
                pipeline={SHADERTOY_PIPELINE}
                onError={(error) => setErrorMessage(error.message)}
            />
            {errorMessage && (
                <div
                    role="alert"
                    style={{
                        position: 'absolute',
                        bottom: 12,
                        left: 12,
                        padding: '8px 12px',
                        borderRadius: 6,
                        background: 'rgba(153, 27, 27, 0.9)',
                        color: '#fff',
                        fontFamily: 'monospace',
                        fontSize: 13,
                    }}
                >
                    {errorMessage}
                </div>
            )}
        </>
    );
}
