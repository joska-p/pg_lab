import { SelectScenario } from './components/SelectScenario';
import { getScenarioEntry } from './registry';
import { useScenarioId } from './store';

export function Scenario() {
    const scenarioId = useScenarioId();
    const { Scenario: ActiveScenario } = getScenarioEntry(scenarioId);

    return <ActiveScenario selector={<SelectScenario />} />;
}

export { Scenario as Experiment };
