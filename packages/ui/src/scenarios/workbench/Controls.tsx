import { useState } from 'react';

import { Checkbox } from '../../components/Checkbox';
import { ControlPanel } from '../../components/ControlPanel';
import { ControlSection } from '../../components/ControlSection';
import { NumberField } from '../../components/NumberField';
import { Readout } from '../../components/Readout';
import { Segmented } from '../../components/Segmented';
import { Select } from '../../components/Select';
import { Slider } from '../../components/Slider';
import { Stack } from '../../components/Stack';
import { ThemeToggle } from '../../components/ThemeToggle';
import type { Background, Borders, Elevation, Radius } from '../../recipes/surface';
import type { ColorNames } from '../../tokens/tint.stylex';
import { CARD_STYLES } from '../../visuals/core/registry';
import type { CardStyleId } from '../../visuals/core/types';

const ALL_COLORS: readonly ColorNames[] = [
    'neutral',
    'aurora',
    'solder',
    'purple',
    'amber',
    'error',
    'aqua',
    'orange',
];

const BACKGROUND_OPTIONS = [
    { value: 'solid', label: 'Solid' },
    { value: 'soft', label: 'Soft' },
    { value: 'none', label: 'None' },
] as const satisfies readonly { value: Background; label: string }[];

const BORDER_OPTIONS = [
    { value: 'none', label: 'None' },
    { value: 'subtle', label: 'Subtle' },
    { value: 'strong', label: 'Strong' },
] as const satisfies readonly { value: Borders; label: string }[];

const RADIUS_OPTIONS = [
    { value: 'none', label: '0' },
    { value: 'sm', label: 'SM' },
    { value: 'md', label: 'MD' },
    { value: 'lg', label: 'LG' },
    { value: 'full', label: 'Full' },
] as const satisfies readonly { value: Radius; label: string }[];

const ELEVATION_OPTIONS = [
    { value: 'flat', label: 'Flat' },
    { value: 'raised', label: 'Raised' },
    { value: 'sunken', label: 'Sunken' },
] as const satisfies readonly { value: Elevation; label: string }[];

const VISUAL_MODE_OPTIONS = [
    { value: 'gallery', label: 'All 10 Styles' },
    { value: 'focus', label: 'Color Focus' },
] as const satisfies readonly { value: 'gallery' | 'focus'; label: string }[];

const VISUAL_STYLE_OPTIONS = CARD_STYLES.map((s) => ({
    value: s.id,
    label: `${s.label} (${s.id})`,
}));

interface ControlsProps {
    activeColor: ColorNames;
    setActiveColor: React.Dispatch<React.SetStateAction<ColorNames>>;
    activeBg: Background;
    setActiveBg: React.Dispatch<React.SetStateAction<Background>>;
    activeBorder: Borders;
    setActiveBorder: React.Dispatch<React.SetStateAction<Borders>>;
    activeRadius: Radius;
    setActiveRadius: React.Dispatch<React.SetStateAction<Radius>>;
    activeElevation: Elevation;
    setActiveElevation: React.Dispatch<React.SetStateAction<Elevation>>;
    isDisabled: boolean;
    setIsDisabled: React.Dispatch<React.SetStateAction<boolean>>;
    visualMode: 'gallery' | 'focus';
    setVisualMode: React.Dispatch<React.SetStateAction<'gallery' | 'focus'>>;
    selectedStyle: CardStyleId;
    setSelectedStyle: React.Dispatch<React.SetStateAction<CardStyleId>>;
    visualSeed: number;
    setVisualSeed: React.Dispatch<React.SetStateAction<number>>;
}

export function Controls(props: ControlsProps) {
    const {
        activeColor,
        setActiveColor,
        activeBg,
        setActiveBg,
        activeBorder,
        setActiveBorder,
        activeRadius,
        setActiveRadius,
        activeElevation,
        setActiveElevation,
        isDisabled,
        setIsDisabled,
        visualMode,
        setVisualMode,
        selectedStyle,
        setSelectedStyle,
        visualSeed,
        setVisualSeed,
    } = props;

    // Interactive form values
    const [sliderVal, setSliderVal] = useState(64);
    const [toggleVal, setToggleVal] = useState(true);
    const [numberVal, setNumberVal] = useState(42);

    return (
        <ControlPanel
            title="Workbench"
            label="Laboratory Workbench Controls"
            action={<ThemeToggle />}
        >
            <ControlSection title="Environment & Shell">
                <Checkbox
                    label="Simulate Disabled State"
                    checked={isDisabled}
                    onCheckedChange={setIsDisabled}
                />
            </ControlSection>

            <ControlSection title="Live Surface Studio">
                <Select<ColorNames>
                    label="Surface Color"
                    value={activeColor}
                    onValueChange={setActiveColor}
                    options={ALL_COLORS.map((c) => ({
                        value: c,
                        label: c,
                    }))}
                />
                <Segmented<Background>
                    label="Background"
                    value={activeBg}
                    onValueChange={setActiveBg}
                    options={BACKGROUND_OPTIONS}
                />
                <Segmented<Borders>
                    label="Border"
                    value={activeBorder}
                    onValueChange={setActiveBorder}
                    options={BORDER_OPTIONS}
                />
                <Segmented<Radius>
                    label="Radius"
                    value={activeRadius}
                    onValueChange={setActiveRadius}
                    options={RADIUS_OPTIONS}
                />
                <Segmented<Elevation>
                    label="Elevation"
                    value={activeElevation}
                    onValueChange={setActiveElevation}
                    options={ELEVATION_OPTIONS}
                />
            </ControlSection>

            <ControlSection title="Lab Parameters">
                <Slider
                    label="Compute Load"
                    min={0}
                    max={100}
                    value={sliderVal}
                    onValueChange={setSliderVal}
                />
                <Checkbox
                    label="GPGPU Double-Buffer"
                    checked={toggleVal}
                    onCheckedChange={setToggleVal}
                    color={activeColor}
                />
                <NumberField
                    label="Iteration Cycles"
                    min={1}
                    max={1000}
                    value={numberVal}
                    onValueChange={setNumberVal}
                />
            </ControlSection>

            <ControlSection title="Visuals Explorer">
                <Segmented<'gallery' | 'focus'>
                    label="View Mode"
                    value={visualMode}
                    onValueChange={setVisualMode}
                    options={VISUAL_MODE_OPTIONS}
                />
                {visualMode === 'focus' ? (
                    <Select<CardStyleId>
                        label="Focused Style"
                        value={selectedStyle}
                        onValueChange={setSelectedStyle}
                        options={VISUAL_STYLE_OPTIONS}
                    />
                ) : null}
                <NumberField
                    label="Visual Seed"
                    min={1}
                    max={99999}
                    value={visualSeed}
                    onValueChange={setVisualSeed}
                />
            </ControlSection>

            <ControlSection title="System Diagnostics">
                <Stack direction="vertical" gap="2">
                    <Readout
                        label="PIPELINE"
                        value="SYNCHRONIZED"
                        color="solder"
                        background="soft"
                    />
                    <Readout label="BACKDROP" value="DARK VEIL" color="aqua" background="soft" />
                </Stack>
            </ControlSection>
        </ControlPanel>
    );
}
