import type { ColorNames } from '../tokens/tint.stylex';

export const COLOR_NAMES = [
    'neutral',
    'aurora',
    'solder',
    'purple',
    'amber',
    'error',
    'aqua',
    'orange',
] as const satisfies readonly ColorNames[];
