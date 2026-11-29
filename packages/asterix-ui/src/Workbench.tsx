import {
    AppShell,
    Badge,
    Button,
    Card,
    Heading,
    Section,
    SegmentedControl,
    SegmentedControlItem,
    Slider,
    Stack,
    Switch,
    Text,
    TextInput,
} from '@astryxdesign/core';
import { useState } from 'react';

type CardVariant = 'default' | 'muted' | 'transparent';
type Elevation = 'none' | 'low' | 'med' | 'high';

const VARIANT_OPTIONS: readonly { value: string; label: string }[] = [
    { value: 'default', label: 'Default' },
    { value: 'muted', label: 'Muted' },
    { value: 'transparent', label: 'Transparent' },
] as const;

const RADIUS_OPTIONS: readonly { value: string; label: string }[] = [
    { value: 'none', label: 'None' },
    { value: 'inner', label: 'Inner' },
    { value: 'element', label: 'Element' },
    { value: 'container', label: 'Container' },
    { value: 'page', label: 'Page' },
    { value: 'full', label: 'Full' },
] as const;

const ELEVATION_OPTIONS: readonly { value: string; label: string }[] = [
    { value: 'none', label: 'Flat' },
    { value: 'low', label: 'Raised' },
    { value: 'med', label: 'Med' },
    { value: 'high', label: 'High' },
] as const;

function isCardVariant(value: string): value is CardVariant {
    return VARIANT_OPTIONS.some((o) => o.value === value);
}

function isElevation(value: string): value is Elevation {
    return ELEVATION_OPTIONS.some((o) => o.value === value);
}

export function Workbench() {
    const [variant, setVariant] = useState<CardVariant>('default');
    const [radius, setRadius] = useState('element');
    const [elevation, setElevation] = useState<Elevation>('none');
    const [isDisabled, setIsDisabled] = useState(false);
    const [sliderValue, setSliderValue] = useState(50);
    const [textValue, setTextValue] = useState('kernel_atlas');

    return (
        <AppShell
            variant="elevated"
            contentPadding={0}
            sideNav={
                <Section padding={3}>
                    <Stack gap={3}>
                        <Heading level={2}>Controls</Heading>

                        <Stack gap={2}>
                            <SegmentedControl
                                label="Variant"
                                value={variant}
                                onChange={(value) => {
                                    if (isCardVariant(value)) {
                                        setVariant(value);
                                    }
                                }}
                                isDisabled={isDisabled}
                            >
                                {VARIANT_OPTIONS.map((o) => (
                                    <SegmentedControlItem
                                        key={o.value}
                                        value={o.value}
                                        label={o.label}
                                    />
                                ))}
                            </SegmentedControl>

                            <SegmentedControl
                                label="Radius"
                                value={radius}
                                onChange={(value) => setRadius(value)}
                                isDisabled={isDisabled}
                            >
                                {RADIUS_OPTIONS.map((o) => (
                                    <SegmentedControlItem
                                        key={o.value}
                                        value={o.value}
                                        label={o.label}
                                    />
                                ))}
                            </SegmentedControl>

                            <SegmentedControl
                                label="Elevation"
                                value={elevation}
                                onChange={(value) => {
                                    if (isElevation(value)) {
                                        setElevation(value);
                                    }
                                }}
                                isDisabled={isDisabled}
                            >
                                {ELEVATION_OPTIONS.map((o) => (
                                    <SegmentedControlItem
                                        key={o.value}
                                        value={o.value}
                                        label={o.label}
                                    />
                                ))}
                            </SegmentedControl>

                            <Switch
                                label="Disabled state"
                                value={isDisabled}
                                onChange={(checked) => setIsDisabled(checked)}
                            />
                        </Stack>

                        <Stack gap={2}>
                            <Heading level={3}>Stage inputs</Heading>
                            <TextInput
                                label="GLSL Entry Identifier"
                                value={textValue}
                                onChange={setTextValue}
                                isDisabled={isDisabled}
                            />
                            <Slider
                                label="Compute Load"
                                min={0}
                                max={100}
                                value={sliderValue}
                                onChange={setSliderValue}
                                isDisabled={isDisabled}
                            />
                        </Stack>
                    </Stack>
                </Section>
            }
        >
            <Section padding={4}>
                <Stack gap={3}>
                    <Heading level={2}>PG_LAB Workbench</Heading>
                    <Text type="body" color="secondary">
                        Creative coding laboratory — component surface controls
                    </Text>

                    <Card variant={variant} elevation={elevation} padding={4}>
                        <Stack gap={3}>
                            <Heading level={3}>Surface Preview</Heading>
                            <Stack direction="horizontal" gap={2}>
                                <Badge label={`Variant: ${variant}`} />
                                <Badge label={`Radius: ${radius}`} />
                                <Badge label={`Elevation: ${elevation}`} />
                                <Badge label={`Disabled: ${isDisabled ? 'yes' : 'no'}`} />
                            </Stack>

                            <Button
                                label="Solid Action"
                                variant="primary"
                                isDisabled={isDisabled}
                                onClick={() => {}}
                            />
                            <Button
                                label="Soft Action"
                                isDisabled={isDisabled}
                                onClick={() => {}}
                            />
                            <Button
                                label="Ghost Action"
                                variant="ghost"
                                isDisabled={isDisabled}
                                onClick={() => {}}
                            />
                        </Stack>
                    </Card>
                </Stack>
            </Section>
        </AppShell>
    );
}
