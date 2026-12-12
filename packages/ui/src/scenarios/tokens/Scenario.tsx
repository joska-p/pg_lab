import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';

import { ControlSection } from '../../components/ControlSection';
import { Grid } from '../../components/Grid';
import { SectionHeading } from '../../components/SectionHeading';
import { Segmented } from '../../components/Segmented';
import { Stack } from '../../components/Stack';
import { Swatch } from '../../components/Swatch';
import { Text } from '../../components/Text';
import { surfaceStyle } from '../../recipes/surface';
import { colorText, tint } from '../../recipes/tint';
import { palette, radius, space, typography } from '../../tokens/const.stylex';
import { surface } from '../../tokens/surface.stylex';
import { COLOR_NAMES } from '../colorNames';
import { ScenarioShell } from '../ScenarioShell';
import type { ScenarioProps } from '../types';

type TokenSectionFilter = 'all' | 'grounds' | 'accents' | 'semantic';

const FILTER_OPTIONS: readonly { value: TokenSectionFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'grounds', label: 'Grounds' },
    { value: 'accents', label: 'Accents' },
    { value: 'semantic', label: 'Semantic' },
];

const DARK_GROUNDS = [
    ['dark0Hard', palette.dark0Hard],
    ['dark0', palette.dark0],
    ['dark0Soft', palette.dark0Soft],
    ['dark1', palette.dark1],
    ['dark2', palette.dark2],
    ['dark3', palette.dark3],
    ['dark4', palette.dark4],
    ['gray244', palette.gray244],
] as const;

const LIGHT_GROUNDS = [
    ['light0Hard', palette.light0Hard],
    ['light0', palette.light0],
    ['light0Soft', palette.light0Soft],
    ['light1', palette.light1],
    ['light2', palette.light2],
    ['light3', palette.light3],
    ['light4', palette.light4],
] as const;

const ACCENT_FAMILIES = [
    {
        name: 'Red',
        bright: palette.brightRed,
        neutral: palette.neutralRed,
        faded: palette.fadedRed,
    },
    {
        name: 'Green',
        bright: palette.brightGreen,
        neutral: palette.neutralGreen,
        faded: palette.fadedGreen,
    },
    {
        name: 'Yellow',
        bright: palette.brightYellow,
        neutral: palette.neutralYellow,
        faded: palette.fadedYellow,
    },
    {
        name: 'Blue',
        bright: palette.brightBlue,
        neutral: palette.neutralBlue,
        faded: palette.fadedBlue,
    },
    {
        name: 'Purple',
        bright: palette.brightPurple,
        neutral: palette.neutralPurple,
        faded: palette.fadedPurple,
    },
    {
        name: 'Aqua',
        bright: palette.brightAqua,
        neutral: palette.neutralAqua,
        faded: palette.fadedAqua,
    },
    {
        name: 'Orange',
        bright: palette.brightOrange,
        neutral: palette.neutralOrange,
        faded: palette.fadedOrange,
    },
] as const;

const cardSurface = surfaceStyle({
    background: 'soft',
    border: 'subtle',
    radius: 'md',
    elevation: 'flat',
});

const styles = stylex.create({
    chip: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['2'],
        padding: space['3'],
    },
    chipColor: {
        height: space['10'],
        borderRadius: radius.sm,
        borderWidth: 1,
        borderStyle: 'solid',
        borderColor: `color-mix(in oklab, ${surface.foreground} 16%, transparent)`,
    },
    chipName: {
        fontFamily: typography.fontFamilyMono,
        fontSize: typography.fontSizeXs,
        fontWeight: typography.fontWeightSemibold,
    },
    chipValue: {
        fontFamily: typography.fontFamilyMono,
        fontSize: typography.fontSizeXs,
        opacity: 0.72,
    },
    accentRow: {
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        gap: space['2'],
    },
    surfacePreview: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: space['4'],
        borderRadius: radius.md,
        backgroundColor: surface.background,
        color: surface.foreground,
        borderWidth: 1,
        borderStyle: 'solid',
        borderColor: `color-mix(in oklab, ${surface.foreground} 20%, transparent)`,
    },
    tintCard: {
        padding: space['3'],
        display: 'flex',
        flexDirection: 'column',
        gap: space['1'],
    },
});

const solidSurface = surfaceStyle({
    background: 'solid',
    border: 'strong',
    radius: 'md',
    elevation: 'raised',
});

function PaletteChip({ name, value }: { name: string; value: string }) {
    return (
        <div {...stylex.props(tint.neutral, cardSurface, styles.chip)}>
            <div {...stylex.props(styles.chipColor)} style={{ backgroundColor: value }} />
            <span {...stylex.props(styles.chipName)}>{name}</span>
            <span {...stylex.props(styles.chipValue)}>{value}</span>
        </div>
    );
}

export function Scenario({ selector }: ScenarioProps) {
    const [filter, setFilter] = useState<TokenSectionFilter>('all');

    const showGrounds = filter === 'all' || filter === 'grounds';
    const showAccents = filter === 'all' || filter === 'accents';
    const showSemantic = filter === 'all' || filter === 'semantic';

    return (
        <ScenarioShell
            title="Tokens"
            selector={selector}
            controls={
                <ControlSection title="View">
                    <Segmented<TokenSectionFilter>
                        label="Filter"
                        options={FILTER_OPTIONS}
                        value={filter}
                        onValueChange={(v) => setFilter(v)}
                    />
                </ControlSection>
            }
        >
            <Stack gap="6">
                {showGrounds ? (
                    <Stack gap="4">
                        <SectionHeading title="Gruvbox Palette" />
                        <Text variant="muted">Dark grounds</Text>
                        <Grid columns="auto-fill" gap="3">
                            {DARK_GROUNDS.map(([name, value]) => (
                                <PaletteChip key={name} name={name} value={value} />
                            ))}
                        </Grid>
                        <Text variant="muted">Light grounds</Text>
                        <Grid columns="auto-fill" gap="3">
                            {LIGHT_GROUNDS.map(([name, value]) => (
                                <PaletteChip key={name} name={name} value={value} />
                            ))}
                        </Grid>
                    </Stack>
                ) : null}

                {showAccents ? (
                    <Stack gap="4">
                        <SectionHeading title="Accents (Bright / Neutral / Faded)" />
                        <Stack gap="2">
                            {ACCENT_FAMILIES.map((family) => (
                                <div key={family.name} {...stylex.props(styles.accentRow)}>
                                    <PaletteChip
                                        name={`bright${family.name}`}
                                        value={family.bright}
                                    />
                                    <PaletteChip
                                        name={`neutral${family.name}`}
                                        value={family.neutral}
                                    />
                                    <PaletteChip
                                        name={`faded${family.name}`}
                                        value={family.faded}
                                    />
                                </div>
                            ))}
                        </Stack>
                    </Stack>
                ) : null}

                {showSemantic ? (
                    <Stack gap="4">
                        <SectionHeading title="Semantic Surface & Tints" />
                        <div {...stylex.props(styles.surfacePreview)}>
                            <span>surface.background / surface.foreground</span>
                            <span {...stylex.props(styles.chipValue)}>
                                light-dark(light0, dark0)
                            </span>
                        </div>
                        <Grid columns="auto-fill" gap="3">
                            {COLOR_NAMES.map((name) => (
                                <div
                                    key={name}
                                    {...stylex.props(tint[name], solidSurface, styles.tintCard)}
                                >
                                    <span {...stylex.props(styles.chipName)}>{name}</span>
                                    <span {...stylex.props(styles.chipValue)}>
                                        onColor contrast
                                    </span>
                                </div>
                            ))}
                        </Grid>
                        <Grid columns="auto-fill" gap="3">
                            {COLOR_NAMES.map((name) => (
                                <div
                                    key={name}
                                    {...stylex.props(tint.neutral, cardSurface, styles.tintCard)}
                                >
                                    <Swatch color={name} name={name} />
                                    <span {...stylex.props(colorText[name], styles.chipName)}>
                                        colorText.{name}
                                    </span>
                                </div>
                            ))}
                        </Grid>
                    </Stack>
                ) : null}
            </Stack>
        </ScenarioShell>
    );
}
