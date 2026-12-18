interface PatternDefinition<TId extends string = string> {
    readonly id: TId;
    readonly label: string;
    /** Index passé au shader (uniform `uPattern`). Doit correspondre aux branches du fragment GLSL. */
    readonly index: number;
}

const DEFAULT_PATTERN_ENTRY = {
    id: 'rosette',
    label: 'Rosace',
    index: 0,
} as const satisfies PatternDefinition;

const PATTERN_ENTRIES = [
    DEFAULT_PATTERN_ENTRY,
    { id: 'clous-de-paris', label: 'Clous de Paris', index: 1 },
    { id: 'soleil', label: 'Soleil', index: 2 },
] as const satisfies readonly PatternDefinition[];

type Pattern = (typeof PATTERN_ENTRIES)[number];

export type PatternId = Pattern['id'];

export const DEFAULT_PATTERN_ID: PatternId = 'rosette';

const patternById = new Map<string, Pattern>(PATTERN_ENTRIES.map((entry) => [entry.id, entry]));

function getPattern(id: PatternId): Pattern {
    return patternById.get(id) ?? DEFAULT_PATTERN_ENTRY;
}

export function getPatternIndex(id: PatternId): number {
    return getPattern(id).index;
}

export const patternOptions: readonly {
    readonly value: PatternId;
    readonly label: string;
}[] = PATTERN_ENTRIES.map(({ id, label }) => ({ value: id, label }));
