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
            .replace(/\.?0+$/u, '')
            .split('.')[1]?.length ?? 0
    );
}

const styles = stylex.create({
    base: {
        display: 'grid',
    },
    rowDisabled: {
        opacity: 0.5,
    },
    label: {
        gridArea: 'label',
    },
    container: {
        gridArea: 'control',
        display: 'flex',
        minHeight: layout.controlTouchTarget,
        alignContent: 'center',
    },
    input: {
        width: '100%',
        margin: 0,
    },
    value: {
        gridArea: 'value',
        minWidth: 'fit-content',
        textAlign: 'right',
        fontVariantNumeric: 'tabular-nums',
    },
});

const directions = stylex.create({
    vertical: {
        gridTemplateColumns: '1fr auto',
        gridTemplateAreas: '"label value" "control control"',
        alignContent: 'start',
        alignItems: 'baseline',
        rowGap: space['2'],
        columnGap: space['3'],
    },
    horizontal: {
        gridTemplateColumns: 'auto 1fr auto',
        gridTemplateAreas: '"label control value"',
        alignContent: 'center',
        alignItems: 'center',
        columnGap: space['3'],
    },
    horizontalNoLabel: {
        gridTemplateColumns: '1fr auto',
        gridTemplateAreas: '"control value"',
        alignContent: 'center',
        alignItems: 'center',
        columnGap: space['3'],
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
    direction?: keyof typeof directions;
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
    direction = 'horizontal',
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

    const layoutStyle =
        direction === 'horizontal' && !label ? directions.horizontalNoLabel : directions[direction];

    return (
        <div {...stylex.props(styles.base, layoutStyle, disabled && styles.rowDisabled)}>
            {label && (
                <label htmlFor={controlId} {...stylex.props(styles.label, fieldText.label)}>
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
