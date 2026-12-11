import { useState } from 'react';

import { Uniforms } from '../../core/pipeline/Uniforms.ts';
import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import { Controls } from './Controls.tsx';
import { Scene } from './Scene.tsx';

export function Scenario() {
    const [uniforms] = useState(() => new Uniforms({ uIntensity: 1 }));

    return (
        <GlazeProvider uniforms={uniforms} pointer={null}>
            <main style={{ position: 'relative', height: '100vh', overflow: 'hidden' }}>
                <Scene />
                <Controls />
            </main>
        </GlazeProvider>
    );
}
