import { useState } from 'react';

import type { PipelineDescription } from '../../core/pipeline/types.ts';
import { GlazeCanvas } from '../../react/GlazeCanvas.tsx';

const SIZE = 512;

const SOURCE_SHADER = `#version 300 es
precision highp float;

uniform float uTime;

out vec4 fragColor;

void main() {
    vec2 uv = gl_FragCoord.xy / vec2(${SIZE}.0);
    vec3 color = 0.5 + 0.5 * cos(uTime + uv.xyx + vec3(0.0, 2.0, 4.0));
    fragColor = vec4(color, 1.0);
}
`;

const VIGNETTE_SHADER = `#version 300 es
precision highp float;

uniform sampler2D uSource;
uniform float uIntensity;

out vec4 fragColor;

void main() {
    vec2 uv = gl_FragCoord.xy / vec2(${SIZE}.0);
    vec4 color = texture(uSource, uv);

    // Vignette : assombrit les bords vers le noir, facteur contrôlé par uIntensity.
    float dist = distance(uv, vec2(0.5));
    float vignetteAmount = smoothstep(0.3, 0.8, dist) * uIntensity;

    fragColor = mix(color, vec4(0.0, 0.0, 0.0, 1.0), vignetteAmount);
}
`;

const DISPLAY_SHADER = `#version 300 es
precision highp float;

uniform sampler2D uVignette;
uniform vec2 uResolution;

out vec4 fragColor;

void main() {
    vec2 uv = gl_FragCoord.xy / uResolution.xy;
    fragColor = texture(uVignette, uv);
}
`;

const POST_PROCESS_PIPELINE: PipelineDescription = {
    resources: [
        {
            id: 'source',
            width: SIZE,
            height: SIZE,
            wrap: 'clamp',
        },
        {
            id: 'vignette',
            width: SIZE,
            height: SIZE,
            wrap: 'clamp',
        },
    ],
    passes: [
        {
            id: 'render-source',
            cadence: 'frame',
            fragmentShader: SOURCE_SHADER,
            target: { resource: 'source' },
        },
        {
            id: 'apply-vignette',
            cadence: 'frame',
            fragmentShader: VIGNETTE_SHADER,
            reads: [{ uniform: 'uSource', resource: 'source' }],
            target: { resource: 'vignette' },
        },
        {
            id: 'display',
            cadence: 'frame',
            fragmentShader: DISPLAY_SHADER,
            reads: [{ uniform: 'uVignette', resource: 'vignette' }],
            target: 'screen',
        },
    ],
};

export function Scene() {
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    return (
        <>
            <GlazeCanvas
                pipeline={POST_PROCESS_PIPELINE}
                onError={(error) => setErrorMessage(error.message)}
                style={{ display: 'block', width: '100%', height: '100%', touchAction: 'none' }}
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
