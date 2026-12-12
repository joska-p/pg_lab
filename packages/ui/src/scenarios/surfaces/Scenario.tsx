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
import { radius, space } from '../../tokens/const.stylex';
import type { ColorNames } from '../../tokens/tint.stylex';
import { COLOR_NAMES, isColorName } from '../colorNames';
import { ScenarioShell } from '../ScenarioShell';
import type { ScenarioProps } from '../types';

type BackdropId = 'none' | keyof typeof shellBackground;

const COLOR_OPTIONS = COLOR_NAMES.map((name) => ({ value: name, label: name }));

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
    previewStage: {
        padding: space['6'],
        borderRadius: radius.lg,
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
    const [activeColor, setActiveColor] = useState<ColorNames>('aurora');
    const [activeBg, setActiveBg] = useState<Background>('soft');
    const [activeBorder, setActiveBorder] = useState<Borders>('subtle');
    const [activeRadius, setActiveRadius] = useState<Radius>('md');
    const [activeElevation, setActiveElevation] = useState<Elevation>('raised');
    const [isDisabled, setIsDisabled] = useState(false);
    const [backdrop, setBackdrop] = useState<BackdropId>('lava-flow');

    function handleReset() {
        setActiveColor('aurora');
        setActiveBg('soft');
        setActiveBorder('subtle');
        setActiveRadius('md');
        setActiveElevation('raised');
        setIsDisabled(false);
        setBackdrop('lava-flow');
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
                            options={COLOR_OPTIONS}
                            value={activeColor}
                            onValueChange={(v) => {
                                if (isColorName(v)) {
                                    setActiveColor(v);
                                }
                            }}
                        />
                        <Segmented
                            label="Background"
                            options={BACKGROUND_OPTIONS}
                            value={activeBg}
                            onValueChange={(v) => setActiveBg(v)}
                        />
                        <Segmented
                            label="Border"
                            options={BORDER_OPTIONS}
                            value={activeBorder}
                            onValueChange={(v) => setActiveBorder(v)}
                        />
                        <Segmented
                            label="Radius"
                            options={RADIUS_OPTIONS}
                            value={activeRadius}
                            onValueChange={(v) => setActiveRadius(v)}
                        />
                        <Segmented
                            label="Elevation"
                            options={ELEVATION_OPTIONS}
                            value={activeElevation}
                            onValueChange={(v) => setActiveElevation(v)}
                        />
                    </ControlSection>
                    <ControlSection title="Context">
                        <Segmented
                            label="Backdrop"
                            options={BACKDROP_OPTIONS}
                            value={backdrop}
                            onValueChange={(v) => setBackdrop(v)}
                        />
                        <Checkbox
                            label="Simulate disabled"
                            checked={isDisabled}
                            onCheckedChange={setIsDisabled}
                        />
                    </ControlSection>
                </>
            }
        >
            <Stack gap="6">
                <SectionHeading title="Surface Studio" />
                <div
                    {...stylex.props(
                        styles.previewStage,
                        backdrop !== 'none' && shellBackground[backdrop],
                    )}
                >
                    <Card
                        color={activeColor}
                        background={activeBg}
                        border={activeBorder}
                        radius={activeRadius}
                        elevation={activeElevation}
                    >
                        <div {...stylex.props(styles.cardBody)}>
                            <div {...stylex.props(styles.row)}>
                                <Led color={activeColor} />
                                <Badge color={activeColor}>{activeColor}</Badge>
                                <Badge color={activeColor} background="solid" border="strong">
                                    {activeBg} / {activeBorder}
                                </Badge>
                            </div>
                            <Text>
                                Live composition surface rendered over{' '}
                                {backdrop === 'none' ? 'plain ground' : backdrop}.
                            </Text>
                            <div {...stylex.props(styles.row)}>
                                <Readout label="Radius" value={activeRadius} color={activeColor} />
                                <Readout
                                    label="Elevation"
                                    value={activeElevation}
                                    color={activeColor}
                                />
                            </div>
                            <div {...stylex.props(styles.row)}>
                                <Button
                                    color={activeColor}
                                    background="solid"
                                    border="strong"
                                    disabled={isDisabled}
                                >
                                    Solid
                                </Button>
                                <Button
                                    color={activeColor}
                                    background="soft"
                                    border="subtle"
                                    disabled={isDisabled}
                                >
                                    Soft
                                </Button>
                                <Button
                                    color="neutral"
                                    background="none"
                                    border="subtle"
                                    onClick={handleReset}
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
