import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { useId } from 'react';

import { interactionStyles } from '../recipes/interactions';
import { tint } from '../recipes/tint';
import { fieldText } from '../recipes/typography';
import { interaction, layout, space } from '../tokens/const.stylex';
import type { ColorNames } from '../tokens/tint.stylex';
import { tintVars } from '../tokens/tint.stylex';

const styles = stylex.create({
    row: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space['3'],
    },
    input: {
        flexShrink: 0,
        margin: 0,
        padding: 0,
        width: layout.checkboxSize,
        height: layout.checkboxSize,

        // Contrôle natif : le navigateur peint la case à cocher, `accent-color`
        // en fournit la teinte. Pas d'`appearance: none`, pas de check dessiné.
        accentColor: tintVars.color,
    },
    labelDisabled: {
        opacity: interaction.disabledOpacity,
    },
});

interface CheckboxProps extends Omit<
    React.ComponentProps<'input'>,
    'style' | 'className' | 'type' | 'onChange'
> {
    label?: string;
    onCheckedChange?: (checked: boolean) => void;
    /** Teinte du contrôle natif (propriété CSS `accent-color`). */
    color?: ColorNames;
    style?: StyleXStyles;
}

export function Checkbox({
    label,
    color = 'neutral',
    checked,
    defaultChecked,
    onCheckedChange,
    disabled = false,
    id: idProp,
    style,
    ...props
}: CheckboxProps) {
    const id = useId();
    const controlId = idProp ?? id;

    return (
        <div {...stylex.props(styles.row)}>
            {label && (
                <label
                    htmlFor={controlId}
                    {...stylex.props(fieldText.label, disabled && styles.labelDisabled)}
                >
                    {label}
                </label>
            )}

            <input
                {...props}
                id={controlId}
                type="checkbox"
                checked={checked}
                defaultChecked={defaultChecked}
                disabled={disabled}
                onChange={(event) => onCheckedChange?.(event.target.checked)}
                {...stylex.props(styles.input, tint[color], interactionStyles({ disabled }), style)}
            />
        </div>
    );
}
