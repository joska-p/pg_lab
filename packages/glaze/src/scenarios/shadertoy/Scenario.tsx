import { useState } from 'react';

import { createShadertoyAdapter } from '../../core/shadertoy/adapter.ts';
import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import { Controls } from './Controls.tsx';
import { DEFAULT_FRAGMENT_SHADER, Scene } from './Scene.tsx';

/** Premier scénario Shadertoy minimal validant la façade <GlazeCanvas>. */
export function Scenario() {
    const [adapter] = useState(() =>
        createShadertoyAdapter({
            fragmentShader: DEFAULT_FRAGMENT_SHADER,
        }),
    );

    return (
        <GlazeProvider view={null}>
            <main style={{ position: 'relative', height: '100vh', overflow: 'hidden' }}>
                <Scene adapter={adapter} />
                <Controls resetAdapter={adapter.reset} />
            </main>
        </GlazeProvider>
    );
}
