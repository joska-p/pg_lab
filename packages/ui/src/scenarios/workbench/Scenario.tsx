import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useState } from 'react';

import { ControlPanel } from '../../components/ControlPanel.tsx';
import type { Background, Borders, Radius, Elevation } from '../../recipes/surface.ts';
import type { ColorNames } from '../../tokens/tint.stylex.ts';
import type { CardStyleId } from '../../visuals/index.ts';
import type { ExperimentProps } from '../types.ts';
import { Controls } from './Controls.tsx';
import { Scene } from './Scene.tsx';

export function Scenario({ selector }: ExperimentProps) {
    // Surface Studio state (live interactive card testing)
    const [activeColor, setActiveColor] = useState<ColorNames>('aurora');
    const [activeBg, setActiveBg] = useState<Background>('soft');
    const [activeBorder, setActiveBorder] = useState<Borders>('subtle');
    const [activeRadius, setActiveRadius] = useState<Radius>('md');
    const [activeElevation, setActiveElevation] = useState<Elevation>('raised');
    const [isDisabled, setIsDisabled] = useState(false);

    // Visuals explorer state
    const [visualMode, setVisualMode] = useState<'gallery' | 'focus'>('gallery');
    const [selectedStyle, setSelectedStyle] = useState<CardStyleId>('circuit');
    const [visualSeed, setVisualSeed] = useState(42);

    return (
        <ExperimentLayout
            panel={
                <ControlPanel>
                    {selector}
                    <Controls
                        activeColor={activeColor}
                        setActiveColor={setActiveColor}
                        activeBg={activeBg}
                        setActiveBg={setActiveBg}
                        activeBorder={activeBorder}
                        setActiveBorder={setActiveBorder}
                        activeRadius={activeRadius}
                        setActiveRadius={setActiveRadius}
                        activeElevation={activeElevation}
                        setActiveElevation={setActiveElevation}
                        isDisabled={isDisabled}
                        setIsDisabled={setIsDisabled}
                        selectedStyle={selectedStyle}
                        setSelectedStyle={setSelectedStyle}
                        visualMode={visualMode}
                        setVisualMode={setVisualMode}
                        visualSeed={visualSeed}
                        setVisualSeed={setVisualSeed}
                    />
                </ControlPanel>
            }
        >
            <Scene
                activeColor={activeColor}
                activeBg={activeBg}
                activeBorder={activeBorder}
                activeRadius={activeRadius}
                activeElevation={activeElevation}
                isDisabled={isDisabled}
                selectedStyle={selectedStyle}
                visualMode={visualMode}
                visualSeed={visualSeed}
            />
        </ExperimentLayout>
    );
}
