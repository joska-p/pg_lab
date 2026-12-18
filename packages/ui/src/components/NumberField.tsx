import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { useId, useState } from 'react';

import { useFieldInvalid } from '../hooks/useFieldInvalid';
import { wellStyles } from '../recipes/fields';
import { fieldText } from '../recipes/typography';
import { interaction, space } from '../tokens/const.stylex';

const styles = stylex.create({
    base: {
        display: 'flex',
        gap: space['2'],
    },

    labelDisabled: {
        opacity: interaction.disabledOpacity,
    },
});

const directions = stylex.create({
    vertical: { flexDirection: 'column', alignItems: 'stretch' },
    horizontal: { flexDirection: 'row', alignItems: 'center' },
});

interface NumberFieldProps extends Omit<
    React.ComponentProps<'input'>,
    | 'style'
    | 'className'
    | 'color'
    | 'type'
    | 'onChange'
    | 'value'
    | 'defaultValue'
    | 'min'
    | 'max'
    | 'step'
> {
    label?: string;
    direction?: keyof typeof directions;
    invalid?: boolean;
    errorMessage?: string;
    min?: number;
    max?: number;
    step?: number;
    value?: number;
    defaultValue?: number;
    onValueChange?: (value: number) => void;
    style?: StyleXStyles;
}

export function NumberField({
    label,
    direction = 'vertical',
    invalid = false,
    errorMessage,
    min = Number.NEGATIVE_INFINITY,
    max = Number.POSITIVE_INFINITY,
    step = 1,
    value,
    defaultValue = 0,
    onValueChange,
    disabled = false,
    id: idProp,
    style,
    ...props
}: NumberFieldProps) {
    const id = useId();
    const controlId = idProp ?? id;
    const messageId = useId();
    const [internal, setInternal] = useState(defaultValue);
    const [draft, setDraft] = useState<string | null>(null);
    const [clampNotice, setClampNotice] = useState<string | null>(null);
    const isControlled = value !== undefined;
    const current = isControlled ? value : internal;
    const isInvalid = invalid || clampNotice !== null;
    const message = errorMessage ?? clampNotice;

    const { ariaInvalid, describedby, markTouched } = useFieldInvalid({
        invalid: isInvalid,
        errorId: message ? messageId : undefined,
    });

    function commit(next: number) {
        const clamped = Math.min(max, Math.max(min, next));

        if (clamped === next) {
            setClampNotice(null);
        } else {
            const bound = next < min ? 'minimum' : 'maximum';

            setClampNotice(`value clamped to ${clamped} (${bound})`);
        }

        if (!isControlled) {
            setInternal(clamped);
        }

        onValueChange?.(clamped);
    }

    function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
        markTouched();
        const raw = event.currentTarget.value;

        setDraft(raw);
        const parsed = Number(raw);

        if (raw !== '' && !Number.isNaN(parsed)) {
            commit(parsed);
        }
    }

    return (
        <div {...stylex.props(styles.base, directions[direction], style)}>
            {label ? (
                <label
                    htmlFor={controlId}
                    {...stylex.props(fieldText.label, disabled && styles.labelDisabled)}
                >
                    {label}
                </label>
            ) : null}

            <input
                {...props}
                id={controlId}
                type="number"
                min={min}
                max={max}
                step={step}
                value={draft ?? String(current)}
                onChange={handleChange}
                onBlur={(event) => {
                    markTouched();
                    props.onBlur?.(event);
                    setDraft(null);
                    setClampNotice(null);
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
                {...stylex.props(fieldText.value, ...wellStyles({ invalid: isInvalid, disabled }))}
            />

            {message && (
                <span id={messageId} {...stylex.props(fieldText.message)}>
                    {message}
                </span>
            )}
        </div>
    );
}
