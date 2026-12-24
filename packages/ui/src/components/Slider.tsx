import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';
import { useId, useRef, useState, useSyncExternalStore } from 'react';

import { wellStyles } from '../recipes/fields';
import { fieldText } from '../recipes/typography';
import { interaction, layout, space, typography } from '../tokens/const.stylex';
import { Button } from './Button';

// ---------------------------------------------------------------------------
// Valeurs
// ---------------------------------------------------------------------------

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

    return precision > 0 ? 'decimal' : 'numeric';
}

interface SliderValueOptions {
    min: number;
    max: number;
    step: number;
    value?: number;
    defaultValue: number;
    onValueChange?: (value: number) => void;
}

function useSliderValue({
    min,
    max,
    step,
    value,
    defaultValue,
    onValueChange,
}: SliderValueOptions) {
    const [internal, setInternal] = useState(defaultValue);
    const isControlled = value !== undefined;
    const current = clamp(isControlled ? value : internal, min, max);
    const precision = decimals(step);

    function normalize(next: number) {
        return clamp(Number(next.toFixed(precision)), min, max);
    }

    function commit(next: number) {
        const normalized = normalize(next);

        if (normalized === current) {
            return;
        }

        if (!isControlled) {
            setInternal(normalized);
        }

        onValueChange?.(normalized);
    }

    return { current, precision, normalize, commit };
}

// ---------------------------------------------------------------------------
// Type de pointeur
// ---------------------------------------------------------------------------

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

function useCoarsePointer() {
    return useSyncExternalStore(subscribeCoarsePointer, getCoarsePointer, () => false);
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Champ numérique
// ---------------------------------------------------------------------------

interface NumberFieldProps {
    id: string;
    name?: string;
    value: number;
    min: number;
    step: number;
    precision: number;
    disabled: boolean;
    isTouch: boolean;
    'aria-label'?: string;
    'aria-describedby'?: string;
    normalize: (value: number) => number;
    onCommit: (value: number) => void;
}

function NumberField({
    value,
    min,
    step,
    precision,
    disabled,
    isTouch,
    normalize,
    onCommit,
    ...inputProps
}: NumberFieldProps) {
    const [draft, setDraft] = useState<string | null>(null);
    const [previousValue, setPreviousValue] = useState(value);
    const skipBlurCommit = useRef(false);
    const valueText = value.toFixed(precision);

    // Un changement de valeur venu d'ailleurs (range, boutons, parent) annule la saisie en cours.
    if (value !== previousValue) {
        setPreviousValue(value);
        setDraft(null);
    }

    function commitDraft(raw: string) {
        const parsed = parseDraft(raw);

        setDraft(null);

        if (parsed !== null) {
            onCommit(parsed);
        }
    }

    function handleFocus(event: React.FocusEvent<HTMLInputElement>) {
        skipBlurCommit.current = false;
        event.currentTarget.select();
    }

    function handleBlur(event: React.FocusEvent<HTMLInputElement>) {
        if (skipBlurCommit.current) {
            skipBlurCommit.current = false;

            return;
        }

        commitDraft(event.currentTarget.value);
    }

    function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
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
            const base = parsed === null ? value : normalize(parsed);
            const delta = event.key === 'ArrowUp' ? step : -step;

            setDraft(null);
            onCommit(base + delta);
        }
    }

    return (
        <input
            {...inputProps}
            type="text"
            value={draft ?? valueText}
            onChange={(event) => setDraft(event.currentTarget.value)}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            inputMode={inputModeFor(min, precision)}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="done"
            {...stylex.props(
                fieldText.value,
                ...wellStyles({ disabled }),
                styles.value,
                isTouch && styles.valueTouch,
            )}
        />
    );
}

// ---------------------------------------------------------------------------
// Variantes
// ---------------------------------------------------------------------------

interface ControlProps {
    rangeId: string;
    fieldId: string;
    label?: string;
    ariaLabel?: string;
    ariaDescribedBy?: string;
    name?: string;
    value: number;
    min: number;
    max: number;
    step: number;
    precision: number;
    disabled: boolean;
    normalize: (value: number) => number;
    onCommit: (value: number) => void;
}

function RangeControl({ rangeId, fieldId, label, ariaLabel, max, ...props }: ControlProps) {
    const { value, min, step, precision, disabled, ariaDescribedBy, onCommit } = props;
    const accessibleName = label ?? ariaLabel;

    return (
        <>
            <input
                id={rangeId}
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={(event) => onCommit(Number(event.currentTarget.value))}
                disabled={disabled}
                aria-label={ariaLabel}
                aria-describedby={ariaDescribedBy}
                aria-valuetext={value.toFixed(precision)}
                {...stylex.props(
                    styles.range,
                    disabled && styles.rangeDisabled,
                    stylex.defaultMarker(),
                )}
            />
            <NumberField
                {...props}
                id={fieldId}
                isTouch={false}
                aria-label={accessibleName ? `${accessibleName} value` : 'value'}
                aria-describedby={ariaDescribedBy}
            />
        </>
    );
}

function StepperControl({ fieldId, label, ariaLabel, max, ...props }: ControlProps) {
    const { value, min, step, disabled, ariaDescribedBy, onCommit } = props;
    const accessibleName = label ?? ariaLabel;

    function renderStepButton(direction: -1 | 1) {
        const isDecrease = direction === -1;
        const verb = isDecrease ? 'Decrease' : 'Increase';

        return (
            <Button
                type="button"
                background="soft"
                border="subtle"
                radius="sm"
                elevation="flat"
                disabled={disabled || (isDecrease ? value <= min : value >= max)}
                aria-label={`${verb} ${accessibleName ?? 'value'}`}
                onClick={() => onCommit(value + direction * step)}
                style={styles.stepButton}
            >
                <span aria-hidden="true">{isDecrease ? '−' : '+'}</span>
            </Button>
        );
    }

    return (
        <>
            {renderStepButton(-1)}
            <NumberField
                {...props}
                id={fieldId}
                isTouch
                // Avec un label visible, c'est lui qui nomme le champ.
                aria-label={label ? undefined : (ariaLabel ?? 'value')}
                aria-describedby={ariaDescribedBy}
            />
            {renderStepButton(1)}
        </>
    );
}

// ---------------------------------------------------------------------------
// Slider
// ---------------------------------------------------------------------------

interface SliderProps {
    label?: string;
    title?: string;
    direction?: 'vertical' | 'horizontal';
    min: number;
    max: number;
    step?: number;
    value?: number;
    defaultValue?: number;
    onValueChange?: (value: number) => void;
    disabled?: boolean;
    id?: string;
    name?: string;
    'aria-label'?: string;
    'aria-describedby'?: string;
    style?: StyleXStyles;
}

export function Slider({
    label,
    title,
    direction = 'horizontal',
    min,
    max,
    step = 1,
    value,
    defaultValue = min,
    onValueChange,
    disabled = false,
    id: idProp,
    name,
    'aria-label': ariaLabel,
    'aria-describedby': ariaDescribedBy,
    style,
}: SliderProps) {
    const generatedRangeId = useId();
    const generatedFieldId = useId();
    const isCoarsePointer = useCoarsePointer();
    const { current, precision, normalize, commit } = useSliderValue({
        min,
        max,
        step,
        value,
        defaultValue,
        onValueChange,
    });

    // `id` va sur le contrôle principal, celui que le label cible.
    const rangeId = isCoarsePointer ? generatedRangeId : (idProp ?? generatedRangeId);
    const fieldId = isCoarsePointer ? (idProp ?? generatedFieldId) : generatedFieldId;

    const layoutStyle =
        direction === 'horizontal' && !label ? directions.horizontalNoLabel : directions[direction];
    const Control = isCoarsePointer ? StepperControl : RangeControl;

    return (
        <div {...stylex.props(styles.base, layoutStyle)} title={title}>
            {label && (
                <label
                    htmlFor={isCoarsePointer ? fieldId : rangeId}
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
                <Control
                    rangeId={rangeId}
                    fieldId={fieldId}
                    label={label}
                    ariaLabel={ariaLabel}
                    ariaDescribedBy={ariaDescribedBy}
                    name={name}
                    value={current}
                    min={min}
                    max={max}
                    step={step}
                    precision={precision}
                    disabled={disabled}
                    normalize={normalize}
                    onCommit={commit}
                />
            </div>
        </div>
    );
}
