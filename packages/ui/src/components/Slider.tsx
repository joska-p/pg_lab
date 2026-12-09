import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { useId, useState } from 'react';

import { fieldText } from '../recipes/typography';
import { layout, space } from '../tokens/const.stylex';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function decimals(step: number) {
    if (Number.isInteger(step)) {
        return 0;
    }
    return (
        step
            .toFixed(10)
            .replace(/\.?0+$/, '')
            .split('.')[1]?.length ?? 0
    );
}

const styles = stylex.create({
    row: {
        display: 'flex',
        alignItems: 'center',
        gap: space['3'],
    },
    rowDisabled: {
        opacity: 0.5,
    },
    container: {
        display: 'flex',
        flex: 1,
        minHeight: layout.controlTouchTarget,
        alignContent: 'center',
    },
    input: {
        width: '100%',
        margin: 0,
    },
    value: {
        minWidth: 'fit-content',
        textAlign: 'right',
        fontVariantNumeric: 'tabular-nums',
    },
});

interface SliderProps extends Omit<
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
    min: number;
    max: number;
    step?: number;
    value?: number;
    defaultValue?: number;
    onValueChange?: (value: number) => void;
    style?: StyleXStyles;
}

export function Slider({
    label,
    min,
    max,
    step = 1,
    value,
    defaultValue = min,
    onValueChange,
    disabled = false,
    id: idProp,
    style,
    ...props
}: SliderProps) {
    const id = useId();
    const controlId = idProp ?? id;
    const [internal, setInternal] = useState(defaultValue);
    const isControlled = value !== undefined;
    const current = clamp(isControlled ? value : internal, min, max);
    const precision = decimals(step);
    const valueText = current.toFixed(precision);

    function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
        // Arrondi à la précision du pas pour éviter 0.30000000000000004.
        const next = clamp(Number(Number(event.currentTarget.value).toFixed(precision)), min, max);
        if (!isControlled) {
            setInternal(next);
        }
        onValueChange?.(next);
    }

    return (
        <div {...stylex.props(styles.row, disabled && styles.rowDisabled)}>
            {label && (
                <label htmlFor={controlId} {...stylex.props(fieldText.label)}>
                    {label}
                </label>
            )}

            <div {...stylex.props(styles.container, style)}>
                <input
                    {...props}
                    id={controlId}
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={current}
                    onChange={handleChange}
                    disabled={disabled}
                    aria-valuenow={current}
                    aria-valuemin={min}
                    aria-valuemax={max}
                    aria-valuetext={valueText}
                    {...stylex.props(styles.input, stylex.defaultMarker())}
                />
            </div>

            <output htmlFor={controlId} {...stylex.props(styles.value, fieldText.value)}>
                {valueText}
            </output>
        </div>
    );
}
