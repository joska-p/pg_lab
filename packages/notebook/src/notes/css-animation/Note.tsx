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
                <div className={styles['canvas']}>
                    <div className={styles['load']}>
                        <div className={styles['ball']} />
                        <div className={styles['ball']} />
                        <div className={styles['ball']} />
                        <div className={styles['shad']} />
                        <div className={styles['shad']} />
                        <div className={styles['shad']} />
                    </div>
                    <div className="text">
                        Cliquez pour stopper la balle. <br />
                        Essayez de les synchroniser.
                    </div>
                </div>
            </article>
        </ExperimentLayout>
    );
}
