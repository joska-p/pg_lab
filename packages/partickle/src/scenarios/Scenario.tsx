import { DEFAULT_SCENARIO_ENTRY } from './registry';

export function Scenario() {
    const { Scenario: ActiveScenario } = DEFAULT_SCENARIO_ENTRY;

    return <ActiveScenario />;
}

export { Scenario as Experiment };
