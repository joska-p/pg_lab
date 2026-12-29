import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useEffect, useState } from 'react';

import { Lessons } from './Lessons';
import { getLessonAnchor } from './lessons';
import { ShowcasePanel } from './Panel';
import type { ShowcaseView } from './Panel';
import { Scene } from './Scene';

export function Scenario() {
    const [view, setView] = useState<ShowcaseView>('lessons');
    const [pendingLessonId, setPendingLessonId] = useState<string | null>(null);

    useEffect(() => {
        if (view !== 'lessons' || pendingLessonId === null) {
            return;
        }

        const frame = window.requestAnimationFrame(() => {
            window.document
                .getElementById(getLessonAnchor(pendingLessonId))
                ?.scrollIntoView({ block: 'start', behavior: 'smooth' });
            setPendingLessonId(null);
        });

        return () => window.cancelAnimationFrame(frame);
    }, [view, pendingLessonId]);

    const selectLesson = (lessonId: string) => {
        setView('lessons');
        setPendingLessonId(lessonId);
    };

    return (
        <ExperimentLayout
            stageLabel={view === 'lessons' ? 'Parcours partickle' : 'Démo finale partickle'}
            panel={
                <ShowcasePanel view={view} onViewChange={setView} onSelectLesson={selectLesson} />
            }
        >
            {view === 'lessons' ? <Lessons onOpenDemo={() => setView('demo')} /> : <Scene />}
        </ExperimentLayout>
    );
}
