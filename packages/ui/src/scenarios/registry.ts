import { lazy } from 'react';
import type { ComponentType } from 'react';

import type { ScenarioProps } from './types';

interface ScenarioEntryDefinition<TId extends string = string> {
    readonly id: TId;
    readonly label: string;
    readonly Scenario: ComponentType<ScenarioProps>;
}

export const DEFAULT_SCENARIO_ENTRY = {
    id: 'tokens',
    label: 'tokens',
    Scenario: lazy(() =>
        import('./tokens/Scenario').then((module) => ({
            default: module.Scenario,
        })),
    ),
} as const satisfies ScenarioEntryDefinition;

const SCENARIO_ENTRIES = [
    DEFAULT_SCENARIO_ENTRY,
    {
        id: 'surfaces',
        label: 'surfaces',
        Scenario: lazy(() =>
            import('./surfaces/Scenario').then((module) => ({
                default: module.Scenario,
            })),
        ),
    },
    {
        id: 'components',
        label: 'components',
        Scenario: lazy(() =>
            import('./components/Scenario').then((module) => ({
                default: module.Scenario,
            })),
        ),
    },
    {
        id: 'visuals',
        label: 'visuals',
        Scenario: lazy(() =>
            import('./visuals/Scenario').then((module) => ({
                default: module.Scenario,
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
