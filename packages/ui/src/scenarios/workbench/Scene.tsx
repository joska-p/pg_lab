import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';

import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Checkbox } from '../../components/Checkbox';
import { ColorField } from '../../components/ColorField';
import { ControlField } from '../../components/ControlField';
import { Grid } from '../../components/Grid';
import { Led } from '../../components/Led';
import { NumberField } from '../../components/NumberField';
import { RadioGroup } from '../../components/RadioGroup';
import { Readout } from '../../components/Readout';
import { SectionHeading } from '../../components/SectionHeading';
import { Segmented } from '../../components/Segmented';
import { Slider } from '../../components/Slider';
import { Stack } from '../../components/Stack';
import { Swatch } from '../../components/Swatch';
import { TextInput } from '../../components/TextInput';
import type { Background, Borders, Elevation, Radius } from '../../recipes/surface';
import { space } from '../../tokens/const.stylex';
import type { ColorNames } from '../../tokens/tint.stylex';
import { CARD_STYLES } from '../../visuals/core/registry';
import type { CardStyleId } from '../../visuals/core/types';
import { GlyphText } from '../../visuals/glyph/GlyphText';
import { Visual } from '../../visuals/Visual';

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

const styles = stylex.create({
    visualCard: {
        position: 'relative',
        minHeight: '20rem',
        minWidth: '20rem',
        aspectRatio: 1,
        overflow: 'hidden',
    },
    visualOverlay: {
        position: 'absolute',
        top: space['3'],
        left: space['3'],
        right: space['3'],
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        pointerEvents: 'none',
        zIndex: 1,
    },
    visualBlurb: {
        fontSize: '0.75rem',
        opacity: 0.85,
    },
    cardContent: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['4'],
    },
    controlsGrid: {
        display: 'grid',
        gridTemplateColumns: {
            default: 'repeat(auto-fit, minmax(280px, 1fr))',
        },
        gap: space['4'],
    },
    swatchGrid: {
        display: 'grid',
        gridTemplateColumns: {
            default: 'repeat(auto-fill, minmax(140px, 1fr))',
        },
        gap: space['3'],
    },
    statusRow: {
        display: 'flex',
        alignItems: 'center',
        gap: space['2'],
    },
});

interface SceneProps {
    activeColor: ColorNames;
    activeBg: Background;
    activeBorder: Borders;
    activeRadius: Radius;
    activeElevation: Elevation;
    isDisabled: boolean;
    selectedStyle: CardStyleId;
    visualMode: 'gallery' | 'focus';
    visualSeed: number;
}

export function Scene(props: SceneProps) {
    const {
        activeColor,
        activeBg,
        activeBorder,
        activeRadius,
        activeElevation,
        isDisabled,
        selectedStyle,
        visualMode,
        visualSeed,
    } = props;

    // Interactive form values
    const [sliderVal, setSliderVal] = useState(64);
    const [speedVal, setSpeedVal] = useState(1.2);
    const [toggleVal, setToggleVal] = useState(true);
    const [checkboxVal, setCheckboxVal] = useState(true);
    const [radioVal, setRadioVal] = useState('balanced');
    const [renderMode, setRenderMode] = useState<'wire' | 'shaded' | 'gpgpu'>('shaded');
    const [numberVal, setNumberVal] = useState(42);
    const [textVal, setTextVal] = useState('kernel_frag_atlas');
    const [colorHex, setColorHex] = useState('#34d399');

    return (
        <>
            {visualMode === 'gallery' ? (
                <Grid columns="2" gap="4">
                    {CARD_STYLES.map((style) => (
                        <Card key={style.id} style={styles.visualCard}>
                            <Visual styleVariant={style.id} seed={visualSeed} color={activeColor} />
                            <div {...stylex.props(styles.visualOverlay)}>
                                <Badge color={activeColor} background="solid" border="subtle">
                                    {style.label}
                                </Badge>
                                <span {...stylex.props(styles.visualBlurb)}>{style.blurb}</span>
                            </div>
                        </Card>
                    ))}
                </Grid>
            ) : (
                <Grid columns="2" gap="4">
                    {ALL_COLORS.map((color, index) => (
                        <Card key={color} style={styles.visualCard}>
                            <Visual
                                styleVariant={selectedStyle}
                                seed={visualSeed + index}
                                color={color}
                            />
                            <div {...stylex.props(styles.visualOverlay)}>
                                <Badge color={color} background="solid" border="subtle">
                                    {selectedStyle} • {color}
                                </Badge>
                            </div>
                        </Card>
                    ))}
                </Grid>
            )}

            <GlyphText style={{ fontSize: 48 }}>Hello world</GlyphText>

            {/* Section 1: Live Composition Studio */}
            <Card
                color={activeColor}
                background={activeBg}
                border={activeBorder}
                radius={activeRadius}
                elevation={activeElevation}
            >
                <div {...stylex.props(styles.cardContent)}>
                    <SectionHeading title="Live Surface Composition Studio" color={activeColor} />
                    <Stack direction="horizontal" gap="3">
                        <Badge color={activeColor} background="solid">
                            Color: {activeColor}
                        </Badge>
                        <Badge color={activeColor} background="soft">
                            Bg: {activeBg}
                        </Badge>
                        <Badge color={activeColor} border="subtle">
                            Radius: {activeRadius}
                        </Badge>
                        <Badge color={activeColor} elevation="raised">
                            Elevation: {activeElevation}
                        </Badge>
                        <Stack direction="horizontal" gap="2">
                            <Led color={activeColor} live={true} />
                            <Readout
                                label="LED"
                                value="ONLINE"
                                color={activeColor}
                                background="soft"
                            />
                        </Stack>
                    </Stack>

                    <Stack direction="horizontal" gap="3">
                        <Button
                            color={activeColor}
                            background="solid"
                            radius={activeRadius}
                            elevation={activeElevation}
                            disabled={isDisabled}
                        >
                            Solid Action
                        </Button>
                        <Button
                            color={activeColor}
                            background="soft"
                            border={activeBorder}
                            radius={activeRadius}
                            disabled={isDisabled}
                        >
                            Soft Action
                        </Button>
                        <Button
                            color={activeColor}
                            background="none"
                            border={activeBorder}
                            radius={activeRadius}
                            disabled={isDisabled}
                        >
                            Ghost Action
                        </Button>
                        <Button
                            color="error"
                            background="soft"
                            border="subtle"
                            radius={activeRadius}
                            disabled={isDisabled}
                        >
                            Reset Settings
                        </Button>
                    </Stack>

                    <Stack direction="horizontal" gap="3">
                        <Readout label="ACTIVE VALUE" value={`${sliderVal}%`} color={activeColor} />
                        <Readout
                            label="SEED"
                            value={`0x${numberVal.toString(16).toUpperCase()}`}
                            color="neutral"
                        />
                        <Readout
                            label="SYNC"
                            value={toggleVal ? 'LOCKED' : 'FREE'}
                            color={toggleVal ? 'solder' : 'amber'}
                        />
                    </Stack>
                </div>
            </Card>

            {/* Section 2: Buttons & States Matrix */}
            <Card color="neutral" background="soft" border="subtle" radius="md">
                <div {...stylex.props(styles.cardContent)}>
                    <SectionHeading title="Button Palette & Surface Variants" color="aurora" />

                    <ControlField label="Solid Palette (Action Primary)">
                        <Stack direction="horizontal" gap="2">
                            {ALL_COLORS.map((col) => (
                                <Button
                                    key={col}
                                    color={col}
                                    background="solid"
                                    disabled={isDisabled}
                                >
                                    {col}
                                </Button>
                            ))}
                        </Stack>
                    </ControlField>

                    <ControlField label="Soft Palette (Action Secondary / Chips)">
                        <Stack direction="horizontal" gap="2">
                            {ALL_COLORS.map((col) => (
                                <Button
                                    key={col}
                                    color={col}
                                    background="soft"
                                    border="subtle"
                                    disabled={isDisabled}
                                >
                                    {col}
                                </Button>
                            ))}
                        </Stack>
                    </ControlField>

                    <ControlField label="Ghost & Outlined Palette">
                        <Stack direction="horizontal" gap="2">
                            {ALL_COLORS.map((col) => (
                                <Button
                                    key={col}
                                    color={col}
                                    background="none"
                                    border="strong"
                                    disabled={isDisabled}
                                >
                                    {col}
                                </Button>
                            ))}
                        </Stack>
                    </ControlField>
                </div>
            </Card>

            {/* Section 3: Input Controls & Sliders */}
            <Card color="neutral" background="soft" border="subtle" radius="md">
                <div {...stylex.props(styles.cardContent)}>
                    <SectionHeading title="Sliders, Toggles & Interactive Inputs" color="solder" />

                    <div {...stylex.props(styles.controlsGrid)}>
                        <Slider
                            label="Modulation Frequency"
                            min={0}
                            max={100}
                            step={1}
                            value={sliderVal}
                            onValueChange={setSliderVal}
                            disabled={isDisabled}
                        />
                        <Slider
                            label="Angular Velocity"
                            min={0}
                            max={5}
                            step={0.1}
                            value={speedVal}
                            onValueChange={setSpeedVal}
                            disabled={isDisabled}
                        />
                        <NumberField
                            label="Buffer Allocation (MB)"
                            min={8}
                            max={512}
                            step={8}
                            value={numberVal}
                            onValueChange={setNumberVal}
                            disabled={isDisabled}
                        />
                        <ColorField
                            label="Palette Master Tint"
                            value={colorHex}
                            onValueChange={setColorHex}
                            color="aqua"
                            live={true}
                            disabled={isDisabled}
                        />
                    </div>

                    <div {...stylex.props(styles.controlsGrid)}>
                        <Checkbox
                            label="Hardware Tessellation Shader"
                            checked={toggleVal}
                            onCheckedChange={setToggleVal}
                            color="solder"
                            disabled={isDisabled}
                        />
                        <Checkbox
                            label="Chromatic Aberration Post-Pass"
                            defaultChecked={false}
                            color="purple"
                            disabled={isDisabled}
                        />
                        <Checkbox
                            label="Multi-Sample Anti-Aliasing (MSAA 4x)"
                            checked={checkboxVal}
                            onCheckedChange={setCheckboxVal}
                            color="aurora"
                            disabled={isDisabled}
                        />
                        <Checkbox
                            label="Anisotropic Texture Filtering"
                            defaultChecked={true}
                            color="neutral"
                            disabled={isDisabled}
                        />
                    </div>

                    <div {...stylex.props(styles.controlsGrid)}>
                        <RadioGroup
                            label="Precision Target"
                            options={[
                                {
                                    value: 'performance',
                                    label: '16-bit Float (Fast)',
                                },
                                {
                                    value: 'balanced',
                                    label: '32-bit Float (Standard)',
                                },
                                {
                                    value: 'cinematic',
                                    label: '64-bit IEEE Double',
                                },
                            ]}
                            value={radioVal}
                            onValueChange={setRadioVal}
                            color="amber"
                            disabled={isDisabled}
                        />
                        <Segmented<'wire' | 'shaded' | 'gpgpu'>
                            label="Render Mode Pipeline"
                            options={
                                [
                                    { value: 'wire', label: 'Wireframe' },
                                    { value: 'shaded', label: 'Shaded' },
                                    {
                                        value: 'gpgpu',
                                        label: 'GPGPU State',
                                    },
                                ] as const
                            }
                            value={renderMode}
                            onValueChange={setRenderMode}
                            color="aqua"
                            disabled={isDisabled}
                        />
                    </div>

                    <div {...stylex.props(styles.controlsGrid)}>
                        <TextInput
                            label="GLSL Entry Identifier"
                            value={textVal}
                            onValueChange={setTextVal}
                            disabled={isDisabled}
                        />
                        <TextInput
                            label="Fault Injection Test"
                            defaultValue="err_overflow_matrix"
                            invalid={true}
                            errorMessage="Index out of range in vertex layout stream"
                            disabled={isDisabled}
                        />
                    </div>
                </div>
            </Card>

            {/* Section 4: Readouts, Status & Leds */}
            <Card color="neutral" background="soft" border="subtle" radius="md">
                <div {...stylex.props(styles.cardContent)}>
                    <SectionHeading title="Telemetry Readouts & Status Indicators" color="amber" />
                    <ControlField label="Diagnostic Metrics Bar">
                        <Stack direction="horizontal" gap="3">
                            <Readout label="FPS" value="59.98" color="solder" background="solid" />
                            <Readout
                                label="GPGPU CYCLES"
                                value={`${sliderVal * 120} /s`}
                                color="aqua"
                                background="soft"
                            />
                            <Readout
                                label="VRAM USE"
                                value={`${numberVal * 2.4} MB`}
                                color="neutral"
                                background="soft"
                            />
                            <Readout
                                label="UNIFORM STATE"
                                value={radioVal.toUpperCase()}
                                color="amber"
                                background="soft"
                            />
                            <Readout
                                label="PASS TIMING"
                                value={`${(speedVal * 4.2).toFixed(2)} ms`}
                                color="purple"
                                background="soft"
                            />
                        </Stack>
                    </ControlField>

                    <ControlField label="LED Hardware Status Array">
                        <Stack direction="horizontal" gap="4">
                            {ALL_COLORS.map((col) => (
                                <div key={col} {...stylex.props(styles.statusRow)}>
                                    <Led color={col} live={col === 'solder' || col === 'aqua'} />
                                    <Badge color={col} background="none" border="subtle">
                                        {col}
                                    </Badge>
                                </div>
                            ))}
                        </Stack>
                    </ControlField>
                </div>
            </Card>

            {/* Section 5: Design Tokens & Palette Swatches */}
            <Card color="neutral" background="soft" border="subtle" radius="md">
                <div {...stylex.props(styles.cardContent)}>
                    <SectionHeading title="Palette Tokens & Surface Recipes" color="purple" />

                    <div {...stylex.props(styles.swatchGrid)}>
                        {ALL_COLORS.map((col) => (
                            <Swatch
                                key={col}
                                color={col}
                                background="solid"
                                border="strong"
                                radius="sm"
                                name={col}
                                meta="Solid / Strong"
                            />
                        ))}
                        {ALL_COLORS.map((col) => (
                            <Swatch
                                key={`${col}-soft`}
                                color={col}
                                background="soft"
                                border="subtle"
                                radius="sm"
                                name={`${col} soft`}
                                meta="Soft / Subtle"
                            />
                        ))}
                    </div>
                </div>
            </Card>
        </>
    );
}
