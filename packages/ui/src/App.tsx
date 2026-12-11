import { ExperimentWrapper } from '@repo/ui/components/ExperimentWrapper';

import { ErrorBoundary } from './components/ErrorBoundary';
import { Scenario } from './scenarios/Scenario';

export function App() {
    return (
        <main>
            <ExperimentWrapper>
                <ErrorBoundary showStack={import.meta.env.DEV}>
                    <Scenario />
                </ErrorBoundary>
            </ExperimentWrapper>
        </main>
    );
}
