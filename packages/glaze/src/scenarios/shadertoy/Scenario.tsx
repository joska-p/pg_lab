import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import type { ScenarioProps } from '../types.ts';
import { Controls } from './Controls.tsx';
import { Scene } from './Scene.tsx';

/** Minimal Shadertoy wrapper scenario with a consumer-owned effect chain. */
export function Scenario({ selector }: ScenarioProps) {
    const [isEffectsEnabled, setIsEffectsEnabled] = useState(false);

    return (
        <GlazeProvider view={null}>
            <ExperimentLayout
                panel={
                    <ControlPanel>
                        {selector}
                        <Controls
                            isEffectsEnabled={isEffectsEnabled}
                            onEffectsEnabledChange={setIsEffectsEnabled}
                        />
                    </ControlPanel>
                }
            >
                <Scene isEffectsEnabled={isEffectsEnabled} />
            </ExperimentLayout>
        </GlazeProvider>
    );
}
