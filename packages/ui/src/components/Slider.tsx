import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { useId, useRef, useState, useSyncExternalStore } from 'react';

import { wellStyles } from '../recipes/fields';
import { fieldText } from '../recipes/typography';
import { interaction, layout, space, typography } from '../tokens/const.stylex';
import { Button } from './Button';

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

const COARSE_POINTER_QUERY = '(pointer: coarse)';

function getCoarsePointer() {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return false;
    }

    return window.matchMedia(COARSE_POINTER_QUERY).matches;
}

function subscribeCoarsePointer(onChange: () => void) {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return () => {};
    }

    const query = window.matchMedia(COARSE_POINTER_QUERY);

    query.addEventListener('change', onChange);

    return () => query.removeEventListener('change', onChange);
}

const styles = stylex.create({
    base: {
        display: 'grid',
    },
    label: {
        // Let the label keep its longest word intact before the control shrinks.
        minWidth: 'min-content',
    },
    labelWrap: {
        whiteSpace: 'normal',
        overflowWrap: 'break-word',
    },
    labelDisabled: {
        opacity: interaction.disabledOpacity,
    },
    control: {
        display: 'flex',
        alignItems: 'center',
        gap: space['3'],
        minWidth: 0,
        minHeight: layout.controlTouchTarget,
    },
    controlTouch: {
        gap: space['1'],
    },
    range: {
        flex: 1,
        minWidth: 0,
        margin: 0,
    },
    rangeDisabled: {
        cursor: interaction.cursorNotAllowed,
        opacity: interaction.disabledOpacity,
    },
    value: {
        width: '5rem',
        flexShrink: 0,
        paddingInline: space['2'],
        textAlign: 'right',
        fontVariantNumeric: 'tabular-nums',
    },
    valueTouch: {
        // 16px avoids the iOS Safari focus zoom on editable fields.
        fontSize: typography.fontSizeMd,
        textAlign: 'center',
    },
    valueTouchFluid: {
        width: 'auto',
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: '5rem',
        minWidth: '4rem',
    },
    stepButton: {
        width: layout.controlTouchTarget,
        minWidth: layout.controlTouchTarget,
        flexShrink: 0,
        paddingInline: 0,
    },
});

const directions = stylex.create({
    vertical: {
        gridTemplateColumns: 'minmax(0, 1fr)',
        gridTemplateAreas: '"label" "control"',
        alignItems: 'center',
        rowGap: space['2'],
    },
    horizontal: {
        gridTemplateColumns: 'auto minmax(0, 1fr)',
        gridTemplateAreas: '"label control"',
        alignItems: 'center',
        columnGap: space['3'],
    },
    horizontalNoLabel: {
        gridTemplateColumns: 'minmax(0, 1fr)',
        gridTemplateAreas: '"control"',
        alignItems: 'center',
    },
});

const touchDirections = stylex.create({
    horizontal: {
        gridTemplateColumns: 'auto minmax(0, 1fr)',
        gridTemplateAreas: '"label control"',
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

function parseDraft(raw: string): number | null {
    const trimmed = raw.trim();

    if (trimmed === '') {
        return null;
    }

    const parsed = Number(trimmed.replace(',', '.'));

    return Number.isFinite(parsed) ? parsed : null;
}

function inputModeFor(
    min: number,
    precision: number,
): React.HTMLAttributes<HTMLInputElement>['inputMode'] {
    if (min < 0) {
        return 'text';
    }

    if (precision > 0) {
        return 'decimal';
    }

    return 'numeric';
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
    const valueInputId = useId();
    const rangeId = idProp ?? id;
    const isCoarsePointer = useSyncExternalStore(
        subscribeCoarsePointer,
        getCoarsePointer,
        () => false,
    );
    const valueId = isCoarsePointer ? (idProp ?? valueInputId) : valueInputId;
    const [internal, setInternal] = useState(defaultValue);
    const [draft, setDraft] = useState<string | null>(null);
    const skipBlurCommit = useRef(false);
    const isControlled = value !== undefined;
    const current = clamp(isControlled ? value : internal, min, max);
    const precision = decimals(step);
    const valueText = current.toFixed(precision);
    const inputMode = inputModeFor(min, precision);

    function normalize(next: number) {
        return clamp(Number(next.toFixed(precision)), min, max);
    }

    function commit(next: number) {
        if (next === current) {
            return;
        }

        if (!isControlled) {
            setInternal(next);
        }

        onValueChange?.(next);
    }

    function commitDraft(raw: string) {
        const parsed = parseDraft(raw);

        setDraft(null);

        if (parsed === null) {
            return;
        }

        commit(normalize(parsed));
    }

    function handleRangeChange(event: React.ChangeEvent<HTMLInputElement>) {
        setDraft(null);
        commit(normalize(Number(event.currentTarget.value)));
    }

    function handleValueChange(event: React.ChangeEvent<HTMLInputElement>) {
        setDraft(event.currentTarget.value);
    }

    function handleValueFocus(event: React.FocusEvent<HTMLInputElement>) {
        skipBlurCommit.current = false;
        event.currentTarget.select();
    }

    function handleValueBlur(event: React.FocusEvent<HTMLInputElement>) {
        if (skipBlurCommit.current) {
            skipBlurCommit.current = false;

            return;
        }

        commitDraft(event.currentTarget.value);
    }

    function handleValueKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
        if (event.nativeEvent.isComposing) {
            return;
        }

        if (event.key === 'Enter') {
            event.preventDefault();
            commitDraft(event.currentTarget.value);
            skipBlurCommit.current = true;
            event.currentTarget.blur();

            return;
        }

        if (event.key === 'Escape' && draft !== null) {
            event.preventDefault();
            event.stopPropagation();
            setDraft(null);

            return;
        }

        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            const parsed = parseDraft(draft ?? valueText);
            const base = parsed === null ? current : normalize(parsed);
            const delta = event.key === 'ArrowUp' ? 1 : -1;

            setDraft(null);
            commit(normalize(base + delta * step));
        }
    }

    function stepDown() {
        setDraft(null);
        commit(normalize(current - step));
    }

    function stepUp() {
        setDraft(null);
        commit(normalize(current + step));
    }

    const layoutStyle =
        direction === 'horizontal' && !label ? directions.horizontalNoLabel : directions[direction];
    const isCompactTouch = isCoarsePointer && direction === 'horizontal' && Boolean(label);
    const touchLayoutStyle = isCompactTouch ? touchDirections.horizontal : null;
    const labelFor = isCoarsePointer ? valueId : rangeId;
    let valueAriaLabel: string | undefined = 'value';

    if (label) {
        valueAriaLabel = isCoarsePointer ? undefined : `${label} value`;
    }

    return (
        <div {...stylex.props(styles.base, layoutStyle, touchLayoutStyle)}>
            {label && (
                <label
                    htmlFor={labelFor}
                    {...stylex.props(
                        styles.label,
                        fieldText.label,
                        isCoarsePointer && styles.labelWrap,
                        disabled && styles.labelDisabled,
                    )}
                >
                    {label}
                </label>
            )}

            <div {...stylex.props(styles.control, isCoarsePointer && styles.controlTouch, style)}>
                {!isCoarsePointer && (
                    <input
                        {...props}
                        id={rangeId}
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={current}
                        onChange={handleRangeChange}
                        disabled={disabled}
                        aria-valuenow={current}
                        aria-valuemin={min}
                        aria-valuemax={max}
                        aria-valuetext={valueText}
                        {...stylex.props(
                            styles.range,
                            disabled && styles.rangeDisabled,
                            stylex.defaultMarker(),
                        )}
                    />
                )}

                {isCoarsePointer && (
                    <Button
                        type="button"
                        background="soft"
                        border="subtle"
                        radius="sm"
                        elevation="flat"
                        disabled={disabled || current <= min}
                        aria-label={label ? `Decrease ${label}` : 'Decrease value'}
                        onClick={stepDown}
                        style={styles.stepButton}
                    >
                        <span aria-hidden="true">−</span>
                    </Button>
                )}

                <input
                    id={valueId}
                    type="text"
                    value={draft ?? valueText}
                    onChange={handleValueChange}
                    onFocus={handleValueFocus}
                    onBlur={handleValueBlur}
                    onKeyDown={handleValueKeyDown}
                    disabled={disabled}
                    inputMode={inputMode}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="done"
                    aria-label={valueAriaLabel}
                    {...stylex.props(
                        fieldText.value,
                        ...wellStyles({ disabled }),
                        styles.value,
                        isCoarsePointer && styles.valueTouch,
                        isCoarsePointer && styles.valueTouchFluid,
                    )}
                />

                {isCoarsePointer && (
                    <Button
                        type="button"
                        background="soft"
                        border="subtle"
                        radius="sm"
                        elevation="flat"
                        disabled={disabled || current >= max}
                        aria-label={label ? `Increase ${label}` : 'Increase value'}
                        onClick={stepUp}
                        style={styles.stepButton}
                    >
                        <span aria-hidden="true">+</span>
                    </Button>
                )}
            </div>
        </div>
    );
}
