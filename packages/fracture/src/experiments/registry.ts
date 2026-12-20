import { lazy } from 'react';
import type { ComponentType } from 'react';

import type { ExperimentProps } from './types';

interface ExperimentEntryDefinition<TId extends string = string> {
    readonly id: TId;
    readonly label: string;
    readonly Experiment: ComponentType<ExperimentProps>;
}

export const DEFAULT_EXPERIMENT_ENTRY = {
    id: 'mandelbroot-naive',
    label: 'mandelbroot-naive',
    Experiment: lazy(() =>
        import('./mandelbroot-naive/Experiment').then((m) => ({
            default: m.Experiment,
        })),
    ),
} as const satisfies ExperimentEntryDefinition;

const EXPERIMENT_ENTRIES = [
    DEFAULT_EXPERIMENT_ENTRY,
    {
        id: 'mandelbroot-perturbation',
        label: 'mandelbroot-perturbation',
        Experiment: lazy(() =>
            import('./mandelbroot-pertubation/Experiment').then((m) => ({
                default: m.Experiment,
            })),
        ),
    },
    {
        id: 'mandelclaude-naive',
        label: 'mandelclaude-naive',
        Experiment: lazy(() =>
            import('./mandelclaude-naive/Experiment').then((m) => ({
                default: m.Experiment,
            })),
        ),
    },
    {
        id: 'mandelclaude-perturbation',
        label: 'mandelclaude-perturbation',
        Experiment: lazy(() =>
            import('./mandelclaude-pertubation/Experiment').then((m) => ({
                default: m.Experiment,
            })),
        ),
    },
    {
        id: 'mandelclaude-perturbation-worker',
        label: 'mandelclaude-perturbation-worker',
        Experiment: lazy(() =>
            import('./mandelclaude-perturbation-worker/Experiment').then((m) => ({
                default: m.Experiment,
            })),
        ),
    },
] as const satisfies readonly ExperimentEntryDefinition[];

export type ExperimentEntry = (typeof EXPERIMENT_ENTRIES)[number];
export type ExperimentEntryId = ExperimentEntry['id'];

const experimentEntryById = new Map<string, ExperimentEntry>(
    EXPERIMENT_ENTRIES.map((entry) => [entry.id, entry]),
);

export function getExperimentEntry(id: ExperimentEntryId): ExperimentEntry {
    return experimentEntryById.get(id) ?? DEFAULT_EXPERIMENT_ENTRY;
}

export const experimentOptions = EXPERIMENT_ENTRIES.map(({ id, label }) => ({
    value: id,
    label,
}));
