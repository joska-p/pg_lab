import { ExperimentWrapper } from '@repo/ui/components/ExperimentWrapper';

import { Experiment } from './Experiment';

export function App() {
    return (
        <main>
            <ExperimentWrapper>
                <Experiment />
            </ExperimentWrapper>
        </main>
    );
}
