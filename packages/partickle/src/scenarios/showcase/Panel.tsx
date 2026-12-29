import { Button } from '@repo/ui/components/Button';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { Segmented } from '@repo/ui/components/Segmented';
import { heading } from '@repo/ui/recipes/typography';
import { space, typography } from '@repo/ui/tokens/const.stylex';
import * as stylex from '@stylexjs/stylex';

import { SelectScenario } from '../components/SelectScenario';
import { Controls } from './Controls';
import { LESSON_CHAPTERS, getLessonsForChapter } from './lessons';

export type ShowcaseView = 'lessons' | 'demo';

const VIEW_OPTIONS = [
    { value: 'lessons', label: 'Parcours' },
    { value: 'demo', label: 'Démo finale' },
] as const satisfies readonly { value: ShowcaseView; label: string }[];

const styles = stylex.create({
    nav: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['4'],
    },
    navSection: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['2'],
    },
    navList: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['1'],
    },
    navButton: {
        width: '100%',
        justifyContent: 'flex-start',
        textAlign: 'left',
        gap: space['3'],
    },
    navNumber: {
        minWidth: '1.5rem',
        fontFamily: typography.fontFamilyMono,
        fontSize: typography.fontSizeXs,
        opacity: 0.65,
    },
    navTitle: {
        fontFamily: typography.fontFamilySans,
        fontSize: typography.fontSizeSm,
        fontWeight: typography.fontWeightMedium,
        lineHeight: typography.lineHeightNormal,
    },
});

interface LessonNavProps {
    readonly onSelectLesson: (lessonId: string) => void;
}

function LessonNav({ onSelectLesson }: LessonNavProps) {
    return (
        <nav aria-label="Leçons du parcours" {...stylex.props(styles.nav)}>
            {LESSON_CHAPTERS.map((chapter) => (
                <section key={chapter.id} {...stylex.props(styles.navSection)}>
                    <h3 {...stylex.props(heading.level3)}>{chapter.label}</h3>
                    <div {...stylex.props(styles.navList)}>
                        {getLessonsForChapter(chapter.id).map((lesson) => (
                            <Button
                                key={lesson.id}
                                color={chapter.tint}
                                background="soft"
                                border="subtle"
                                radius="sm"
                                elevation="flat"
                                style={styles.navButton}
                                onClick={() => onSelectLesson(lesson.id)}
                            >
                                <span {...stylex.props(styles.navNumber)}>{lesson.number}</span>
                                <span {...stylex.props(styles.navTitle)}>{lesson.title}</span>
                            </Button>
                        ))}
                    </div>
                </section>
            ))}
        </nav>
    );
}

interface ShowcasePanelProps {
    readonly view: ShowcaseView;
    readonly onViewChange: (view: ShowcaseView) => void;
    readonly onSelectLesson: (lessonId: string) => void;
}

export function ShowcasePanel({ view, onViewChange, onSelectLesson }: ShowcasePanelProps) {
    return (
        <ControlPanel>
            <SelectScenario />

            <Segmented
                label="Vue"
                color="amber"
                options={VIEW_OPTIONS}
                value={view}
                onValueChange={onViewChange}
            />
            {view === 'lessons' ? <LessonNav onSelectLesson={onSelectLesson} /> : <Controls />}
        </ControlPanel>
    );
}
