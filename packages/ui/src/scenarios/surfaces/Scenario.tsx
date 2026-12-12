import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';

import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Checkbox } from '../../components/Checkbox';
import { ControlSection } from '../../components/ControlSection';
import { Grid } from '../../components/Grid';
import { Led } from '../../components/Led';
import { Readout } from '../../components/Readout';
import { SectionHeading } from '../../components/SectionHeading';
import { Segmented } from '../../components/Segmented';
import { Select } from '../../components/Select';
import { Stack } from '../../components/Stack';
import { Swatch } from '../../components/Swatch';
import { Text } from '../../components/Text';
import { shellBackground } from '../../recipes/shellBackground';
import type { Background, Borders, Elevation, Radius } from '../../recipes/surface';
import { interaction, radius, space } from '../../tokens/const.stylex';
import type { ColorNames } from '../../tokens/tint.stylex';
import { COLOR_NAMES } from '../colorNames';
import { ScenarioShell } from '../ScenarioShell';
import type { ScenarioProps } from '../types';

type BackdropId = 'none' | keyof typeof shellBackground;

interface SurfaceStudioState {
    color: ColorNames;
    background: Background;
    border: Borders;
    radius: Radius;
    elevation: Elevation;
    isDisabled: boolean;
    backdrop: BackdropId;
}

const DEFAULT_STUDIO_STATE: SurfaceStudioState = {
    color: 'aurora',
    background: 'soft',
    border: 'subtle',
    radius: 'md',
    elevation: 'raised',
    isDisabled: false,
    backdrop: 'lava-flow',
};

const BACKGROUND_OPTIONS: readonly { value: Background; label: string }[] = [
    { value: 'solid', label: 'Solid' },
    { value: 'soft', label: 'Soft' },
    { value: 'none', label: 'None' },
];

const BORDER_OPTIONS: readonly { value: Borders; label: string }[] = [
    { value: 'none', label: 'None' },
    { value: 'subtle', label: 'Subtle' },
    { value: 'strong', label: 'Strong' },
];

const RADIUS_OPTIONS: readonly { value: Radius; label: string }[] = [
    { value: 'none', label: '0' },
    { value: 'sm', label: 'SM' },
    { value: 'md', label: 'MD' },
    { value: 'lg', label: 'LG' },
    { value: 'xl', label: 'XL' },
    { value: 'full', label: 'Full' },
];

const ELEVATION_OPTIONS: readonly { value: Elevation; label: string }[] = [
    { value: 'flat', label: 'Flat' },
    { value: 'raised', label: 'Raised' },
    { value: 'sunken', label: 'Sunken' },
];

const BACKDROP_OPTIONS: readonly { value: BackdropId; label: string }[] = [
    { value: 'none', label: 'None' },
    { value: 'thermal-magma', label: 'Magma' },
    { value: 'auroral-fluid', label: 'Auroral' },
    { value: 'lava-flow', label: 'Lava' },
];

const styles = stylex.create({
    previewContainer: {
        padding: space['6'],
        borderRadius: radius.lg,
    },
    disabledSurface: {
        opacity: interaction.disabledOpacity,
    },
    cardBody: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['4'],
    },
    row: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: space['3'],
    },
});

export function Scenario({ selector }: ScenarioProps) {
    const [studio, setStudio] = useState<SurfaceStudioState>(DEFAULT_STUDIO_STATE);

    function updateStudio<K extends keyof SurfaceStudioState>(
        key: K,
        value: SurfaceStudioState[K],
    ) {
        setStudio((prev) => ({ ...prev, [key]: value }));
    }

    return (
        <ScenarioShell
            title="Surfaces"
            selector={selector}
            controls={
                <>
                    <ControlSection title="Surface Recipe">
                        <Select
                            label="Tint"
                            options={COLOR_NAMES}
                            value={studio.color}
                            onValueChange={(value) => updateStudio('color', value)}
                        />
                        <Segmented<Background>
                            label="Background"
                            options={BACKGROUND_OPTIONS}
                            value={studio.background}
                            onValueChange={(value) => updateStudio('background', value)}
                        />
                        <Segmented<Borders>
                            label="Border"
                            options={BORDER_OPTIONS}
                            value={studio.border}
                            onValueChange={(value) => updateStudio('border', value)}
                        />
                        <Segmented<Radius>
                            label="Radius"
                            options={RADIUS_OPTIONS}
                            value={studio.radius}
                            onValueChange={(value) => updateStudio('radius', value)}
                        />
                        <Segmented<Elevation>
                            label="Elevation"
                            options={ELEVATION_OPTIONS}
                            value={studio.elevation}
                            onValueChange={(value) => updateStudio('elevation', value)}
                        />
                    </ControlSection>
                    <ControlSection title="Context">
                        <Segmented<BackdropId>
                            label="Backdrop"
                            options={BACKDROP_OPTIONS}
                            value={studio.backdrop}
                            onValueChange={(value) => updateStudio('backdrop', value)}
                        />
                        <Checkbox
                            label="Simulate disabled"
                            checked={studio.isDisabled}
                            onCheckedChange={(checked) => updateStudio('isDisabled', checked)}
                        />
                    </ControlSection>
                </>
            }
        >
            <Stack gap="6">
                <SectionHeading title="Surface Studio" />
                <div
                    {...stylex.props(
                        styles.previewContainer,
                        studio.backdrop !== 'none' && shellBackground[studio.backdrop],
                    )}
                >
                    <Card
                        color={studio.color}
                        background={studio.background}
                        border={studio.border}
                        radius={studio.radius}
                        elevation={studio.elevation}
                        style={studio.isDisabled ? styles.disabledSurface : undefined}
                    >
                        <div {...stylex.props(styles.cardBody)}>
                            <div {...stylex.props(styles.row)}>
                                <Led color={studio.color} />
                                <Badge color={studio.color}>{studio.color}</Badge>
                                <Badge color={studio.color} background="solid" border="strong">
                                    {studio.background} / {studio.border}
                                </Badge>
                            </div>
                            <Text>
                                Live composition surface rendered over{' '}
                                {studio.backdrop === 'none' ? 'plain ground' : studio.backdrop}.
                            </Text>
                            <div {...stylex.props(styles.row)}>
                                <Readout
                                    label="Radius"
                                    value={studio.radius}
                                    color={studio.color}
                                />
                                <Readout
                                    label="Elevation"
                                    value={studio.elevation}
                                    color={studio.color}
                                />
                            </div>
                            <div {...stylex.props(styles.row)}>
                                <Button
                                    color={studio.color}
                                    background="solid"
                                    border="strong"
                                    disabled={studio.isDisabled}
                                >
                                    Solid
                                </Button>
                                <Button
                                    color={studio.color}
                                    background="soft"
                                    border="subtle"
                                    disabled={studio.isDisabled}
                                >
                                    Soft
                                </Button>
                                <Button
                                    color="neutral"
                                    background="none"
                                    border="subtle"
                                    onClick={() => setStudio(DEFAULT_STUDIO_STATE)}
                                >
                                    Reset
                                </Button>
                            </div>
                        </div>
                    </Card>
                </div>

                <SectionHeading title="All Tints" />
                <Grid columns="auto-fill" gap="3">
                    {COLOR_NAMES.map((name) => (
                        <Swatch key={name} color={name} name={name} />
                    ))}
                </Grid>
            </Stack>
        </ScenarioShell>
    );
}
