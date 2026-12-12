import type { ColorNames } from '../tokens/tint.stylex';

export const COLOR_NAMES: readonly ColorNames[] = [
    'neutral',
    'aurora',
    'solder',
    'purple',
    'amber',
    'error',
    'aqua',
    'orange',
];

const colorNameSet = new Set<string>(COLOR_NAMES);

export function isColorName(value: string): value is ColorNames {
    return colorNameSet.has(value);
}
