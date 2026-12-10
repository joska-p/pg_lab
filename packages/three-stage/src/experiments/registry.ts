import { lazy } from 'react';
import type { ComponentType } from 'react';

import type { ExperimentProps } from './types';

interface ExperimentEntryDefinition<TId extends string = string> {
    readonly id: TId;
    readonly label: string;
    readonly Experiment: ComponentType<ExperimentProps>;
}

export const DEFAULT_EXPERIMENT_ENTRY = {
    id: 'getStarted',
    label: 'Get started',
    Experiment: lazy(() =>
        import('./getStarted/Experiment').then((m) => ({
            default: m.Experiment,
        })),
    ),
} as const satisfies ExperimentEntryDefinition;

const EXPERIMENT_ENTRIES = [
    DEFAULT_EXPERIMENT_ENTRY,

    {
        id: 'stage',
        label: 'Stage',
        Experiment: lazy(() =>
            import('./stage/Experiment').then((m) => ({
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
