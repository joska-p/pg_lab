import { useState } from 'react';

import type { PipelineDescription } from '../../core/pipeline/types.ts';
import { GlazeCanvas } from '../../react/GlazeCanvas.tsx';

const MANDELBROT_FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform vec2 uViewCenter;
uniform float uViewZoom;

out vec4 fragColor;

void main() {
    float halfScale = 0.5 * min(uResolution.x, uResolution.y);
    vec2 scene = (gl_FragCoord.xy - 0.5 * uResolution) / halfScale;
    vec2 c = uViewCenter + scene / uViewZoom;

    vec2 z = vec2(0.0);
    const int MAX_ITERATIONS = 160;
    int iteration = 0;

    for (int i = 0; i < MAX_ITERATIONS; i++) {
        if (dot(z, z) > 4.0) {
            break;
        }
        z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
        iteration++;
    }

    if (iteration == MAX_ITERATIONS) {
        fragColor = vec4(0.04, 0.05, 0.08, 1.0);
        return;
    }

    float smoothCount = float(iteration) - log2(log2(dot(z, z))) + 4.0;
    float t = smoothCount * 0.08;
    vec3 color = 0.5 + 0.5 * cos(t + vec3(0.0, 0.7, 1.4));
    fragColor = vec4(color, 1.0);
}
`;

const FRACTAL_PIPELINE: PipelineDescription = {
    passes: [
        {
            id: 'mandelbrot',
            cadence: 'frame',
            fragmentShader: MANDELBROT_FRAGMENT_SHADER,
            target: 'screen',
        },
    ],
};

export function Scene() {
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    return (
        <>
            <GlazeCanvas
                pipeline={FRACTAL_PIPELINE}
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
