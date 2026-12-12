import type { ReactNode } from 'react';

import { ControlPanel } from '../components/ControlPanel';
import { ExperimentLayout } from '../components/ExperimentLayout';
import { ThemeToggle } from '../components/ThemeToggle';

interface ScenarioShellProps {
    title: string;
    selector: ReactNode;
    controls?: ReactNode;
    children: ReactNode;
}

export function ScenarioShell({ title, selector, controls, children }: ScenarioShellProps) {
    return (
        <ExperimentLayout
            stageLabel={title}
            panel={
                <ControlPanel title={title} action={<ThemeToggle />}>
                    {selector}
                    {controls}
                </ControlPanel>
            }
        >
            {children}
        </ExperimentLayout>
    );
}
