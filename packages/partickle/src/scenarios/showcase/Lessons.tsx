import { Badge } from '@repo/ui/components/Badge';
import { Button } from '@repo/ui/components/Button';
import { Card } from '@repo/ui/components/Card';
import { SectionHeading } from '@repo/ui/components/SectionHeading';
import { Stack } from '@repo/ui/components/Stack';
import { borderWidth, radius, space, typography } from '@repo/ui/tokens/const.stylex';
import { surface } from '@repo/ui/tokens/surface.stylex';
import { colors } from '@repo/ui/tokens/tint.stylex';
import * as stylex from '@stylexjs/stylex';

import {
    LESSON_CHAPTERS,
    LESSON_SUMMARIES,
    getLessonAnchor,
    getLessonsForChapter,
} from './lessons';

const muted = `color-mix(in oklab, ${surface.foreground} 68%, transparent)`;
const rule = `color-mix(in oklab, ${surface.foreground} 12%, transparent)`;

const styles = stylex.create({
    page: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['10'],
        width: '100%',
        maxWidth: '62rem',
        marginInline: 'auto',
        paddingBlock: space['2'],
        paddingInline: space['1'],
        color: surface.foreground,
    },
    header: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['4'],
    },
    eyebrow: {
        margin: 0,
        fontFamily: typography.fontFamilyMono,
        fontSize: typography.fontSizeXs,
        fontWeight: typography.fontWeightMedium,
        letterSpacing: typography.letterSpacingWide,
        textTransform: 'uppercase',
        color: colors.amber,
    },
    title: {
        margin: 0,
        fontFamily: typography.fontFamilySans,
        fontSize: typography.fontSize3xl,
        fontWeight: typography.fontWeightBold,
        lineHeight: 1.05,
        letterSpacing: typography.letterSpacingTight,
        color: surface.foreground,
    },
    lede: {
        margin: 0,
        maxWidth: '48rem',
        fontFamily: typography.fontFamilySans,
        fontSize: typography.fontSizeLg,
        lineHeight: typography.lineHeightRelaxed,
        color: muted,
    },
    chapter: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['4'],
    },
    chapterIntro: {
        margin: 0,
        fontFamily: typography.fontFamilySans,
        fontSize: typography.fontSizeSm,
        lineHeight: typography.lineHeightNormal,
        color: muted,
    },
    lessonList: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['4'],
    },
    lessonHeader: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'baseline',
        gap: space['3'],
    },
    lessonTitle: {
        margin: 0,
        fontFamily: typography.fontFamilySans,
        fontSize: typography.fontSizeXl,
        fontWeight: typography.fontWeightSemibold,
        lineHeight: typography.lineHeightTight,
        letterSpacing: typography.letterSpacingTight,
        color: surface.foreground,
    },
    summary: {
        margin: 0,
        fontFamily: typography.fontFamilySans,
        fontSize: typography.fontSizeSm,
        lineHeight: typography.lineHeightRelaxed,
        color: muted,
    },
    points: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['2'],
        margin: 0,
        paddingInlineStart: space['5'],
        fontFamily: typography.fontFamilySans,
        fontSize: typography.fontSizeSm,
        lineHeight: typography.lineHeightRelaxed,
        color: surface.foreground,
    },
    snippet: {
        margin: 0,
        padding: space['3'],
        overflowX: 'auto',
        borderWidth: borderWidth.hairline,
        borderStyle: 'solid',
        borderColor: rule,
        borderRadius: radius.sm,
        backgroundColor: `color-mix(in oklab, ${surface.foreground} 7%, ${surface.background})`,
        fontFamily: typography.fontFamilyMono,
        fontSize: typography.fontSizeXs,
        lineHeight: typography.lineHeightNormal,
        color: surface.foreground,
        whiteSpace: 'pre',
    },
    footer: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space['3'],
        paddingTop: space['3'],
        borderTopWidth: borderWidth.hairline,
        borderTopStyle: 'solid',
        borderTopColor: rule,
    },
    source: {
        fontFamily: typography.fontFamilySans,
        fontSize: typography.fontSizeXs,
        color: colors.aqua,
        textDecorationLine: 'underline',
        textUnderlineOffset: '0.16em',
    },
    cta: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['4'],
    },
    ctaTitle: {
        margin: 0,
        fontFamily: typography.fontFamilySans,
        fontSize: typography.fontSizeXl,
        fontWeight: typography.fontWeightSemibold,
        lineHeight: typography.lineHeightTight,
        color: surface.foreground,
    },
});

interface LessonsProps {
    readonly onOpenDemo: () => void;
}

export function Lessons({ onOpenDemo }: LessonsProps) {
    return (
        <article {...stylex.props(styles.page)}>
            <header {...stylex.props(styles.header)}>
                <p {...stylex.props(styles.eyebrow)}>partickle · parcours</p>
                <h1 {...stylex.props(styles.title)}>Du point au système de particules</h1>
                <p {...stylex.props(styles.lede)}>
                    Les onze leçons du parcours, condensées en une seule page : la physique du
                    noyau, l’image, l’architecture CPU/GPU et les interactions. La démo finale ouvre
                    la bibliothèque complète avec ses presets, ses moteurs et ses traînées.
                </p>
                <Stack direction="horizontal" gap="2">
                    <Badge color="amber" background="soft" border="subtle" elevation="flat">
                        {LESSON_SUMMARIES.length} leçons
                    </Badge>
                    <Badge color="aqua" background="soft" border="subtle" elevation="flat">
                        Canvas 2D + WebGL2
                    </Badge>
                    <Badge color="purple" background="soft" border="subtle" elevation="flat">
                        CPU + GPU
                    </Badge>
                </Stack>
            </header>

            {LESSON_CHAPTERS.map((chapter) => (
                <section
                    key={chapter.id}
                    aria-labelledby={`chapter-${chapter.id}`}
                    {...stylex.props(styles.chapter)}
                >
                    <Stack gap="2">
                        <SectionHeading title={chapter.label} color={chapter.tint} />
                        <p {...stylex.props(styles.chapterIntro)}>{chapter.summary}</p>
                    </Stack>
                    <div {...stylex.props(styles.lessonList)}>
                        {getLessonsForChapter(chapter.id).map((lesson) => (
                            <Card
                                key={lesson.id}
                                id={getLessonAnchor(lesson.id)}
                                color={chapter.tint}
                                background="soft"
                                border="subtle"
                                radius="lg"
                                elevation="flat"
                            >
                                <div {...stylex.props(styles.lessonHeader)}>
                                    <Badge
                                        color={chapter.tint}
                                        background="soft"
                                        border="subtle"
                                        elevation="flat"
                                    >
                                        Leçon {lesson.number}
                                    </Badge>
                                    <h3 {...stylex.props(styles.lessonTitle)}>{lesson.title}</h3>
                                </div>
                                <p {...stylex.props(styles.summary)}>{lesson.summary}</p>
                                <ul {...stylex.props(styles.points)}>
                                    {lesson.points.map((point) => (
                                        <li key={point}>{point}</li>
                                    ))}
                                </ul>
                                <pre {...stylex.props(styles.snippet)}>
                                    <code>{lesson.snippet}</code>
                                </pre>
                                <div {...stylex.props(styles.footer)}>
                                    <a
                                        href={lesson.source.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        {...stylex.props(styles.source)}
                                    >
                                        Source : {lesson.source.label}
                                    </a>
                                </div>
                            </Card>
                        ))}
                    </div>
                </section>
            ))}

            <Card color="amber" background="soft" border="strong" radius="lg" elevation="raised">
                <div {...stylex.props(styles.cta)}>
                    <h2 {...stylex.props(styles.ctaTitle)}>La démo finale</h2>
                    <p {...stylex.props(styles.summary)}>
                        Les mêmes idées réunies dans une seule scène : presets Feu, Fumée,
                        Étincelles, Brasier et Nébuleuse, champ de forces au pointeur, traînées
                        réglables en direct, moteurs CPU/GPU et HUD de debug.
                    </p>
                    <Stack direction="horizontal" gap="3">
                        <Button
                            color="amber"
                            background="solid"
                            border="subtle"
                            radius="md"
                            elevation="raised"
                            onClick={onOpenDemo}
                        >
                            Ouvrir la démo finale
                        </Button>
                    </Stack>
                </div>
            </Card>
        </article>
    );
}
