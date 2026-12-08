import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { useId } from 'react';

import { useFieldInvalid } from '../hooks/useFieldInvalid';
import { wellStyles } from '../recipes/fields';
import { fieldText } from '../recipes/typography';
import { interaction, space } from '../tokens/const.stylex';

const styles = stylex.create({
    col: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['2'],
    },
    textarea: {
        resize: 'vertical',
    },
    labelDisabled: {
        opacity: interaction.disabledOpacity,
    },
});

interface TextAreaProps extends Omit<
    React.ComponentProps<'textarea'>,
    'style' | 'className' | 'color' | 'onChange' | 'value' | 'defaultValue'
> {
    label?: string;
    invalid?: boolean;
    errorMessage?: string;
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    style?: StyleXStyles;
}

export function TextArea({
    label,
    invalid = false,
    errorMessage,
    rows = 3,
    value,
    defaultValue,
    onValueChange,
    disabled = false,
    id: idProp,
    style,
    ...props
}: TextAreaProps) {
    const id = useId();
    const controlId = idProp ?? id;
    const messageId = useId();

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

            <textarea
                {...props}
                id={controlId}
                rows={rows}
                value={value}
                defaultValue={defaultValue}
                onChange={(event) => {
                    markTouched();
                    onValueChange?.(event.currentTarget.value);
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
                    fieldText.value,
                    styles.textarea,
                    ...wellStyles({ invalid, disabled }),
                )}
            />

            {errorMessage ? (
                <span id={messageId} {...stylex.props(fieldText.message)}>
                    {errorMessage}
                </span>
            ) : null}
        </div>
    );
}
