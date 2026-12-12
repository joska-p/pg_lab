import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';

import { Card } from '../../components/Card';
import { ControlSection } from '../../components/ControlSection';
import { Grid } from '../../components/Grid';
import { NumberField } from '../../components/NumberField';
import { SectionHeading } from '../../components/SectionHeading';
import { Segmented } from '../../components/Segmented';
import { Select } from '../../components/Select';
import { Stack } from '../../components/Stack';
import { space } from '../../tokens/const.stylex';
import type { ColorNames } from '../../tokens/tint.stylex';
import { CARD_STYLES } from '../../visuals/core/registry';
import type { CardStyleId } from '../../visuals/core/types';
import { GlyphText } from '../../visuals/glyph/GlyphText';
import { Visual } from '../../visuals/Visual';
import { COLOR_NAMES } from '../colorNames';
import { ScenarioShell } from '../ScenarioShell';
import type { ScenarioProps } from '../types';

type VisualMode = 'gallery' | 'focus';

const MODE_OPTIONS: readonly { value: VisualMode; label: string }[] = [
    { value: 'gallery', label: 'Gallery' },
    { value: 'focus', label: 'Focus' },
];

const STYLE_OPTIONS = CARD_STYLES.map((styleMeta) => ({
    value: styleMeta.id,
    label: styleMeta.label,
}));

const GALLERY_COLOR_BY_STYLE: Record<CardStyleId, ColorNames> = {
    atlas: 'neutral',
    circuit: 'aurora',
    constellation: 'solder',
    contour: 'purple',
    glyph: 'amber',
    lattice: 'error',
    orbit: 'aqua',
    radar: 'orange',
    spectrum: 'neutral',
    weave: 'aurora',
};

const styles = stylex.create({
    cardSlot: {
        position: 'relative',
        minHeight: '140px',
        overflow: 'hidden',
        padding: space['3'],
    },
});

export function Scenario({ selector }: ScenarioProps) {
    const [mode, setMode] = useState<VisualMode>('gallery');
    const [selectedStyle, setSelectedStyle] = useState<CardStyleId>('circuit');
    const [seed, setSeed] = useState(42);
    const [glyphSample, setGlyphSample] = useState('Hello world');

    const cards =
        mode === 'gallery'
            ? CARD_STYLES.map((styleMeta, index) => ({
                  key: styleMeta.id,
                  styleVariant: styleMeta.id,
                  color: GALLERY_COLOR_BY_STYLE[styleMeta.id],
                  seed: seed + index,
              }))
            : COLOR_NAMES.map((color, index) => ({
                  key: color,
                  styleVariant: selectedStyle,
                  color,
                  seed: seed + index,
              }));

    return (
        <ScenarioShell
            title="Visuals"
            selector={selector}
            controls={
                <ControlSection title="Visuals Explorer">
                    <Segmented<VisualMode>
                        label="Mode"
                        options={MODE_OPTIONS}
                        value={mode}
                        onValueChange={setMode}
                    />
                    {mode === 'focus' ? (
                        <Select<CardStyleId>
                            label="Style"
                            options={STYLE_OPTIONS}
                            value={selectedStyle}
                            onValueChange={setSelectedStyle}
                        />
                    ) : null}
                    <NumberField
                        label="Seed"
                        value={seed}
                        onValueChange={(value) => setSeed(Number.isFinite(value) ? value : 0)}
                    />
                    <Segmented
                        label="Glyph Sample"
                        options={[
                            { value: 'Hello world', label: 'Hello' },
                            { value: 'PG_LAB 01', label: 'PG_LAB' },
                        ]}
                        value={glyphSample}
                        onValueChange={setGlyphSample}
                    />
                </ControlSection>
            }
        >
            <Stack gap="6">
                <SectionHeading title="Visuals" />
                <GlyphText style={{ fontSize: 48 }}>{glyphSample}</GlyphText>
                <Grid columns="auto-fill" gap="4">
                    {cards.map((card) => (
                        <Card
                            key={card.key}
                            color={card.color}
                            background="soft"
                            border="subtle"
                            style={styles.cardSlot}
                        >
                            <Visual
                                styleVariant={card.styleVariant}
                                color={card.color}
                                seed={card.seed}
                            />
                        </Card>
                    ))}
                </Grid>
            </Stack>
        </ScenarioShell>
    );
}
