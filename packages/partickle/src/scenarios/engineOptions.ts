import type { EngineKind } from '../engine/types';

export const ENGINE_OPTIONS = [
    { value: 'cpu', label: 'CPU' },
    { value: 'gpu', label: 'GPU' },
] as const satisfies readonly { value: EngineKind; label: string }[];
