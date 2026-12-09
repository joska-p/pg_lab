import { interactionStyles } from '@repo/ui/recipes/interactions';
import { borderWidth, layout, radius, space } from '@repo/ui/tokens/const.stylex';
import { colors } from '@repo/ui/tokens/tint.stylex';
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { useId } from 'react';

import { applyPalette } from '../../stores/mosaic/actions';
import { useCurrentPalette, useCurrentPalettes } from '../../stores/mosaic/selectors';

const COLOR_KEYS = ['--color-0', '--color-1', '--color-2', '--color-3', '--color-4'] as const;

const styles = stylex.create({
    group: {
        display: 'flex',
        flexDirection: 'row',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: space['2'],
    },

    option: {
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        gap: layout.colorSwatchPad,
        margin: 0,
        padding: layout.colorSwatchPad,
        borderWidth: 0,
        borderRadius: radius.sm,
        backgroundColor: 'transparent',
        outline: {
            default: 'none',
            [stylex.when.descendant(':focus-visible')]: '2px solid currentColor',
        },
        outlineOffset: '2px',
    },

    input: {
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        margin: 0,
        opacity: 0,
        cursor: 'inherit',
    },

    ring: {
        boxShadow: `0 0 0 3px ${colors.neutral}`,
    },

    strip: {
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        borderRadius: radius.sm,
        borderWidth: borderWidth.hairline,
        borderStyle: 'solid',
        borderColor: colors.neutral,
    },

    box: (color: string) => ({
        width: space['6'],
        height: space['6'],
        backgroundColor: color,
    }),
});

interface PalettePickerProps {
    style?: StyleXStyles;
}

function PalettePicker({ style }: PalettePickerProps) {
    const currentPalette = useCurrentPalette();
    const currentPalettes = useCurrentPalettes();
    const name = useId();

    return (
        <div role="radiogroup" aria-label="Color palettes" {...stylex.props(styles.group, style)}>
            {currentPalettes.map((palette, index) => {
                const selected = palette.id === currentPalette.id;

                return (
                    <label
                        key={palette.id}
                        title={palette.id}
                        {...stylex.props(
                            styles.option,
                            interactionStyles(),
                            selected ? styles.ring : null,
                        )}
                    >
                        <input
                            type="radio"
                            name={name}
                            value={palette.id}
                            checked={selected}
                            aria-label={`Palette ${String(index + 1)} of ${String(currentPalettes.length)}`}
                            onChange={() => {
                                applyPalette(palette);
                            }}
                            {...stylex.props(styles.input, stylex.defaultMarker())}
                        />
                        <span aria-hidden {...stylex.props(styles.strip)}>
                            {COLOR_KEYS.map((colorKey) => (
                                <span
                                    key={colorKey}
                                    {...stylex.props(styles.box(palette[colorKey]))}
                                />
                            ))}
                        </span>
                    </label>
                );
            })}
        </div>
    );
}

export { PalettePicker };
