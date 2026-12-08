import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { useId } from 'react';

import { useFieldInvalid } from '../hooks/useFieldInvalid';
import { wellStyles } from '../recipes/fields';
import { fieldText } from '../recipes/typography';
import { interaction, layout, space, typography } from '../tokens/const.stylex';

interface SelectOption<T extends string> {
    value: T;
    label?: string;
}

interface SelectProps<T extends string> extends Omit<
    React.ComponentProps<'select'>,
    'style' | 'className' | 'color' | 'onChange' | 'value' | 'defaultValue'
> {
    label?: string;
    invalid?: boolean;
    errorMessage?: string;
    options: readonly T[] | readonly SelectOption<T>[];
    value?: T;
    defaultValue?: T;
    placeholder?: string;
    font?: 'mono' | 'sans';
    onValueChange?: (value: T) => void;
    style?: StyleXStyles;
}

const styles = stylex.create({
    col: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['2'],
        width: '100%',
    },
    wrap: {
        position: 'relative',
        display: 'flex',
        flex: 1,
        minWidth: 0,
    },
    select: {
        appearance: 'none',
        width: '100%',
        minWidth: 0,
        margin: 0,
        paddingBlock: space['2'],
        paddingLeft: space['3'],
        paddingRight: space['8'],
    },
    fontSans: {
        fontFamily: typography.fontFamilySans,
    },
    chevron: {
        position: 'absolute',
        right: space['3'],
        top: '50%',
        transform: 'translateY(-50%)',
        width: layout.chevronSize,
        height: layout.chevronSize,
        pointerEvents: 'none',
    },
    labelDisabled: {
        opacity: interaction.disabledOpacity,
    },
});

export function Select<T extends string>({
    label,
    invalid = false,
    errorMessage,
    options,
    value,
    defaultValue,
    placeholder,
    font = 'mono',
    onValueChange,
    disabled = false,
    id: idProp,
    style,
    ...props
}: SelectProps<T>) {
    const id = useId();
    const controlId = idProp ?? id;
    const messageId = useId();

    const items: SelectOption<T>[] = (options as readonly (T | SelectOption<T>)[]).map((option) =>
        typeof option === 'string' ? { value: option } : option,
    );

    /**
     * Le DOM renvoie une chaîne : on la rapproche des options connues pour n'émettre que des
     * valeurs de type `T`, sans assertion.
     */
    function findSelected(rawValue: string): SelectOption<T> | undefined {
        return items.find((option) => option.value === rawValue);
    }

    // Sans valeur contrôlée : avec placeholder on sélectionne l'option vide,
    // sinon le navigateur sélectionne naturellement la première option.
    const uncontrolledDefault =
        value === undefined ? (defaultValue ?? (placeholder ? '' : undefined)) : undefined;

    const { ariaInvalid, describedby, markTouched } = useFieldInvalid({
        invalid,
        errorId: errorMessage ? messageId : undefined,
    });

    return (
        <div {...stylex.props(styles.col, style)}>
            {label ? (
                <label
                    htmlFor={controlId}
                    {...stylex.props(fieldText.label, disabled && styles.labelDisabled)}
                >
                    {label}
                </label>
            ) : null}

            <div {...stylex.props(styles.wrap)}>
                <select
                    {...props}
                    id={controlId}
                    value={value}
                    defaultValue={uncontrolledDefault}
                    onChange={(event) => {
                        markTouched();
                        const selected = findSelected(event.currentTarget.value);

                        if (selected) {
                            onValueChange?.(selected.value);
                        }
                    }}
                    onBlur={(event) => {
                        markTouched();
                        props.onBlur?.(event);
                    }}
                    onInput={(event) => {
                        markTouched();
                        props.onInput?.(event);
                    }}
                    onInvalid={(event) => {
                        markTouched();
                        props.onInvalid?.(event);
                    }}
                    disabled={disabled}
                    aria-invalid={ariaInvalid}
                    aria-describedby={describedby}
                    {...stylex.props(
                        styles.select,
                        font === 'sans' ? styles.fontSans : fieldText.value,
                        ...wellStyles({ invalid, disabled }),
                    )}
                >
                    {placeholder ? (
                        <option value="" disabled>
                            {placeholder}
                        </option>
                    ) : null}
                    {items.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label ?? option.value}
                        </option>
                    ))}
                </select>
                <svg viewBox="0 0 12 12" aria-hidden {...stylex.props(styles.chevron)}>
                    <path
                        d="M2.5 4.5 6 8l3.5-3.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </div>

            {errorMessage ? (
                <span id={messageId} {...stylex.props(fieldText.message)}>
                    {errorMessage}
                </span>
            ) : null}
        </div>
    );
}
