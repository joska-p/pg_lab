import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';

import type { NoteProps } from '../types';
import { Commands } from './commands';
import { Scene } from './Scene';

export function Note({ selector }: NoteProps) {
    return (
        <ExperimentLayout
            panel={
                <ControlPanel>
                    {selector}
                    <Commands />
                </ControlPanel>
            }
        >
            <Scene />
        </ExperimentLayout>
    );
}
