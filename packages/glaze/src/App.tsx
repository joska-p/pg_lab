import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';
import { ExperimentWrapper } from '@repo/ui/components/ExperimentWrapper';

import { Scenario } from './scenarios/Scenario';

export function App() {
    return (
        <main>
            <ExperimentWrapper>
                <ErrorBoundary>
                    <Scenario />
                </ErrorBoundary>
            </ExperimentWrapper>
        </main>
    );
}
