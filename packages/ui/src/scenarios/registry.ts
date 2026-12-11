import { lazy } from 'react';
import type { ComponentType } from 'react';

import type { ScenarioProps } from './types';

interface ScenarioEntryDefinition<TId extends string = string> {
    readonly id: TId;
    readonly label: string;
    readonly Scenario: ComponentType<ScenarioProps>;
}

export const DEFAULT_SCENARIO_ENTRY = {
    id: 'workbench',
    label: 'workbench',
    Scenario: lazy(() =>
        import('./workbench/Scenario').then((m) => ({
            default: m.Scenario,
        })),
    ),
} as const satisfies ScenarioEntryDefinition;

const SCENARIO_ENTRIES = [
    DEFAULT_SCENARIO_ENTRY,
    {
        id: 'randomart',
        label: 'randomart-pipeline',
        Scenario: lazy(() =>
            import('./randomart/Scenario').then((m) => ({
                default: m.Scenario,
            })),
        ),
    },
] as const satisfies readonly ScenarioEntryDefinition[];

export type ScenarioEntry = (typeof SCENARIO_ENTRIES)[number];
export type ScenarioEntryId = ScenarioEntry['id'];

const scenarioEntryById = new Map<string, ScenarioEntry>(
    SCENARIO_ENTRIES.map((entry) => [entry.id, entry]),
);

export function isScenarioEntryId(id: string): id is ScenarioEntryId {
    return scenarioEntryById.has(id);
}

export function getScenarioEntry(id: ScenarioEntryId): ScenarioEntry {
    return scenarioEntryById.get(id) ?? DEFAULT_SCENARIO_ENTRY;
}

export const scenarioOptions = SCENARIO_ENTRIES.map(({ id, label }) => ({
    value: id,
    label,
}));
