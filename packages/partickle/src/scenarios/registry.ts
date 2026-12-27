import { lazy } from 'react';
import type { ComponentType } from 'react';

import type { ScenarioProps } from './types';

interface ScenarioEntryDefinition<TId extends string = string> {
    readonly id: TId;
    readonly label: string;
    readonly Scenario: ComponentType<ScenarioProps>;
}

export const DEFAULT_SCENARIO_ENTRY = {
    id: 'exercise01',
    label: 'Exercice 01',
    Scenario: lazy(() =>
        import('./exercise01/Scenario').then((m) => ({
            default: m.Scenario,
        })),
    ),
} as const satisfies ScenarioEntryDefinition;

const SCENARIO_ENTRIES = [
    DEFAULT_SCENARIO_ENTRY,
    {
        id: 'exercise02',
        label: 'Exercice 02',
        Scenario: lazy(() =>
            import('./exercise02/Scenario').then((m) => ({
                default: m.Scenario,
            })),
        ),
    },
    {
        id: 'exercise03',
        label: 'Exercice 03',
        Scenario: lazy(() =>
            import('./exercise03/Scenario').then((m) => ({
                default: m.Scenario,
            })),
        ),
    },
    {
        id: 'exercise04',
        label: 'Exercice 04',
        Scenario: lazy(() =>
            import('./exercise04/Scenario').then((m) => ({
                default: m.Scenario,
            })),
        ),
    },
    {
        id: 'exercise05',
        label: 'Exercice 05',
        Scenario: lazy(() =>
            import('./exercise05/Scenario').then((m) => ({
                default: m.Scenario,
            })),
        ),
    },
    {
        id: 'exercise06',
        label: 'Exercice 06',
        Scenario: lazy(() =>
            import('./exercise06/Scenario').then((m) => ({
                default: m.Scenario,
            })),
        ),
    },
    {
        id: 'exercise07',
        label: 'Exercice 07',
        Scenario: lazy(() =>
            import('./exercise07/Scenario').then((m) => ({
                default: m.Scenario,
            })),
        ),
    },
    {
        id: 'exercise08',
        label: 'Exercice 08',
        Scenario: lazy(() =>
            import('./exercise08/Scenario').then((m) => ({
                default: m.Scenario,
            })),
        ),
    },
    {
        id: 'exercise09',
        label: 'Exercice 09',
        Scenario: lazy(() =>
            import('./exercise09/Scenario').then((m) => ({
                default: m.Scenario,
            })),
        ),
    },
    {
        id: 'exercise10',
        label: 'Exercice 10',
        Scenario: lazy(() =>
            import('./exercise10/Scenario').then((m) => ({
                default: m.Scenario,
            })),
        ),
    },
    {
        id: 'exercise11',
        label: 'Exercice 11',
        Scenario: lazy(() =>
            import('./exercise11/Scenario').then((m) => ({
                default: m.Scenario,
            })),
        ),
    },
    {
        id: 'classroom',
        label: 'Cours & références',
        Scenario: lazy(() =>
            import('./classroom/Scenario').then((m) => ({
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

export function getScenarioEntry(id: string): ScenarioEntry {
    return scenarioEntryById.get(id) ?? DEFAULT_SCENARIO_ENTRY;
}

export const scenarioOptions = SCENARIO_ENTRIES.map(({ id, label }) => ({
    value: id,
    label,
}));
