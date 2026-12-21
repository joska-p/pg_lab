import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';

import type { NoteProps } from '../types';
import { Commands } from './commands';

import styles from './style.module.css';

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
            <article className={styles['article']}>
                <h2 className={styles['title']}>Css animation</h2>
                <div className={styles['canvas']}>test</div>
            </article>
        </ExperimentLayout>
    );
}
