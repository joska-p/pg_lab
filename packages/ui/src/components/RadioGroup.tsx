import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { useId } from 'react';

import { interactionStyles } from '../recipes/interactions';
import { tint } from '../recipes/tint';
import { fieldText } from '../recipes/typography';
import { interaction, layout, space } from '../tokens/const.stylex';
import type { ColorNames } from '../tokens/tint.stylex';
import { tintVars } from '../tokens/tint.stylex';

interface RadioOption<T extends string> {
    value: T;
    label?: string;
}

interface RadioGroupProps<T extends string> {
    label?: string;
    direction?: keyof typeof directions;
    options: readonly T[] | readonly RadioOption<T>[];
    value?: T;
    defaultValue?: T;
    onValueChange?: (value: T) => void;
    /** Nom du champ pour les formulaires natifs. Généré automatiquement sinon. */
    name?: string;
    disabled?: boolean;
    id?: string;
    /** Teinte des contrôles natifs (propriété CSS `accent-color`). */
    color?: ColorNames;
    style?: StyleXStyles;
}

const styles = stylex.create({
    base: {
        display: 'flex',
    },
    options: {
        display: 'flex',
        gap: space['4'],
        flex: 1,
        minWidth: 0,
    },
    option: {
        display: 'flex',
        alignItems: 'center',
        gap: space['2'],
        minHeight: layout.radioOptionMinHeight,
    },
    optionDisabled: {
        opacity: interaction.disabledOpacity,
    },
    input: {
        flexShrink: 0,
        margin: 0,
        padding: 0,
        width: layout.radioCircleSize,
        height: layout.radioCircleSize,

        // Contrôle natif : le navigateur peint le bouton radio, `accent-color`
        // en fournit la teinte.
        accentColor: tintVars.color,
    },
});

const directions = stylex.create({
    vertical: { flexDirection: 'column', alignItems: 'stretch', gap: space['2'] },
    horizontal: { flexDirection: 'row', alignItems: 'center', gap: space['3'] },
});

const optionsDirections = stylex.create({
    vertical: { flexDirection: 'column' },
    horizontal: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
});

export function RadioGroup<T extends string>({
    label,
    direction = 'horizontal',
    color = 'neutral',
    options,
    value,
    defaultValue,
    onValueChange,
    name: nameProp,
    disabled = false,
    id: idProp,
    style,
}: RadioGroupProps<T>) {
    const id = useId();
    const groupId = idProp ?? id;
    const generatedName = useId();
    const name = nameProp ?? generatedName;
    const isControlled = value !== undefined;

    const items: RadioOption<T>[] = (options as readonly (T | RadioOption<T>)[]).map((option) =>
        typeof option === 'string' ? { value: option } : option,
    );
    const initial = defaultValue ?? items[0]?.value;

    return (
        <div {...stylex.props(styles.base, directions[direction])}>
            {label ? (
                <span id={groupId} {...stylex.props(fieldText.label)}>
                    {label}
                </span>
            ) : null}

            <div
                role="radiogroup"
                aria-labelledby={label ? groupId : undefined}
                aria-disabled={disabled || undefined}
                {...stylex.props(styles.options, optionsDirections[direction], style)}
            >
                {items.map((option) => (
                    <label
                        key={option.value}
                        {...stylex.props(
                            styles.option,
                            fieldText.value,
                            disabled && styles.optionDisabled,
                        )}
                    >
                        <input
                            type="radio"
                            name={name}
                            value={option.value}
                            {...(isControlled
                                ? { checked: option.value === value }
                                : { defaultChecked: option.value === initial })}
                            disabled={disabled}
                            onChange={() => onValueChange?.(option.value)}
                            {...stylex.props(
                                styles.input,
                                tint[color],
                                interactionStyles({ disabled }),
                            )}
                        />
                        {option.label ?? option.value}
                    </label>
                ))}
            </div>
        </div>
    );
}
