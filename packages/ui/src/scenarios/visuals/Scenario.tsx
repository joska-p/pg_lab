import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';

import { ControlSection } from '../../components/ControlSection';
import { Grid } from '../../components/Grid';
import { NumberField } from '../../components/NumberField';
import { SectionHeading } from '../../components/SectionHeading';
import { Segmented } from '../../components/Segmented';
import { Select } from '../../components/Select';
import { Stack } from '../../components/Stack';
import { space } from '../../tokens/const.stylex';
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

const styles = stylex.create({
    cardSlot: {
        minHeight: '140px',
        padding: space['3'],
    },
});

export function Scenario({ selector }: ScenarioProps) {
    const [mode, setMode] = useState<VisualMode>('gallery');
    const [selectedStyle, setSelectedStyle] = useState<CardStyleId>('circuit');
    const [seed, setSeed] = useState(42);
    const [glyphSample, setGlyphSample] = useState('Hello world');

    return (
        <ScenarioShell
            title="Visuals"
            selector={selector}
            controls={
                <ControlSection title="Visuals Explorer">
                    <Segmented
                        label="Mode"
                        options={MODE_OPTIONS}
                        value={mode}
                        onValueChange={(v) => setMode(v)}
                    />
                    {mode === 'focus' ? (
                        <Select
                            label="Style"
                            options={STYLE_OPTIONS}
                            value={selectedStyle}
                            onValueChange={(v) => {
                                const next = STYLE_OPTIONS.find((o) => o.value === v);
                                if (next) {
                                    setSelectedStyle(next.value);
                                }
                            }}
                        />
                    ) : null}
                    <NumberField
                        label="Seed"
                        value={seed}
                        onValueChange={(v) => setSeed(Number.isFinite(v) ? v : 0)}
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
                {mode === 'gallery' ? (
                    <Grid columns="auto-fill" gap="4">
                        {CARD_STYLES.map((styleMeta, index) => (
                            <Visual
                                key={styleMeta.id}
                                styleVariant={styleMeta.id}
                                color={COLOR_NAMES[index % COLOR_NAMES.length] ?? 'aurora'}
                                seed={seed + index}
                                style={styles.cardSlot}
                            />
                        ))}
                    </Grid>
                ) : (
                    <Grid columns="auto-fill" gap="4">
                        {COLOR_NAMES.map((color, index) => (
                            <Visual
                                key={color}
                                styleVariant={selectedStyle}
                                color={color}
                                seed={seed + index}
                                style={styles.cardSlot}
                            />
                        ))}
                    </Grid>
                )}
            </Stack>
        </ScenarioShell>
    );
}
