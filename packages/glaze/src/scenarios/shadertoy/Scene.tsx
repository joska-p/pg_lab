import { useState } from 'react';

import { GlazeCanvas } from '../../react/GlazeCanvas.tsx';
import { SHADERTOY_DIRECT_PIPELINE, SHADERTOY_EFFECTS_PIPELINE } from './pipeline.ts';

interface SceneProps {
    readonly isEffectsEnabled: boolean;
}

export function Scene({ isEffectsEnabled }: SceneProps) {
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    return (
        <>
            <GlazeCanvas
                pipeline={isEffectsEnabled ? SHADERTOY_EFFECTS_PIPELINE : SHADERTOY_DIRECT_PIPELINE}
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
