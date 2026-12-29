import { lazy } from 'react';
import type { ComponentType } from 'react';

interface ScenarioEntryDefinition<TId extends string = string> {
    readonly id: TId;
    readonly label: string;
    readonly Scenario: ComponentType;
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

export const SCENARIO_ENTRIES = [DEFAULT_SCENARIO_ENTRY] as const;

export type ScenarioEntry = (typeof SCENARIO_ENTRIES)[number];
export type ScenarioEntryId = ScenarioEntry['id'];

export const scenarioOptions = SCENARIO_ENTRIES.map((scenario) => ({
    value: scenario.id,
    label: scenario.label,
}));
