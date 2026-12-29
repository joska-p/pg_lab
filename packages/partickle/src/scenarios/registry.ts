import { lazy } from 'react';
import type { ComponentType } from 'react';

import type { ScenarioProps } from './types';

interface ScenarioEntryDefinition<TId extends string = string> {
    readonly id: TId;
    readonly label: string;
    readonly Scenario: ComponentType<ScenarioProps>;
}

export const DEFAULT_SCENARIO_ENTRY = {
    id: 'lesson01',
    label: 'Du point au système de particules',
    Scenario: lazy(() =>
        import('./lesson01/Scenario').then((m) => ({
            default: m.Scenario,
        })),
    ),
} as const satisfies ScenarioEntryDefinition;

export const SCENARIO_ENTRIES = [
    DEFAULT_SCENARIO_ENTRY,
    {
        id: 'freestyle',
        label: 'freestyle',
        Scenario: lazy(() =>
            import('./freestyle/Scenario').then((m) => ({
                default: m.Scenario,
            })),
        ),
    },
    {
        id: 'noise-field',
        label: 'Champ de bruit',
        Scenario: lazy(() =>
            import('./noiseField/Scenario').then((m) => ({
                default: m.Scenario,
            })),
        ),
    },
] as const;

export type ScenarioEntry = (typeof SCENARIO_ENTRIES)[number];
export type ScenarioEntryId = ScenarioEntry['id'];

const scenarioEntryById = new Map<string, ScenarioEntry>(
    SCENARIO_ENTRIES.map((entry) => [entry.id, entry]),
);

export function getScenarioEntry(id: ScenarioEntryId): ScenarioEntry {
    return scenarioEntryById.get(id) ?? DEFAULT_SCENARIO_ENTRY;
}

export const scenarioOptions = SCENARIO_ENTRIES.map((scenario) => ({
    value: scenario.id,
    label: scenario.label,
}));
