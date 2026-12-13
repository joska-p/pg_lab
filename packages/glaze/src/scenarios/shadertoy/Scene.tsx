import { useState } from 'react';

import type { ShadertoyAdapter } from '../../core/shadertoy/types.ts';
import { GlazeCanvas } from '../../react/GlazeCanvas.tsx';

export const DEFAULT_FRAGMENT_SHADER = `
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec3 color = 0.5 + 0.5 * cos(iTime + uv.xyx + vec3(0.0, 2.0, 4.0));
    fragColor = vec4(color, 1.0);
}
`;

interface SceneProps {
    adapter: ShadertoyAdapter;
}

export function Scene({ adapter }: SceneProps) {
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    return (
        <>
            <GlazeCanvas
                pipeline={adapter.description}
                frameUniforms={adapter.frameUniforms}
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
