interface HeightModeDefinition<TId extends string = string> {
    readonly id: TId;
    readonly label: string;
    /** Index passed to the relief shader as `uHeightMode`, matching the branches in relief.glsl. */
    readonly index: number;
}

const DEFAULT_HEIGHT_MODE_ENTRY = {
    id: 'distance',
    label: 'Distance au bord',
    index: 0,
} as const satisfies HeightModeDefinition;

const HEIGHT_MODE_ENTRIES = [
    DEFAULT_HEIGHT_MODE_ENTRY,
    { id: 'iteration', label: 'Itérations lissées', index: 1 },
] as const satisfies readonly HeightModeDefinition[];

type HeightMode = (typeof HEIGHT_MODE_ENTRIES)[number];

export type HeightModeId = HeightMode['id'];

export const DEFAULT_HEIGHT_MODE_ID: HeightModeId = DEFAULT_HEIGHT_MODE_ENTRY.id;

const heightModeById = new Map<string, HeightMode>(
    HEIGHT_MODE_ENTRIES.map((entry) => [entry.id, entry]),
);

function getHeightMode(id: HeightModeId): HeightMode {
    return heightModeById.get(id) ?? DEFAULT_HEIGHT_MODE_ENTRY;
}

export function getHeightModeIndex(id: HeightModeId): number {
    return getHeightMode(id).index;
}

export const heightModeOptions: readonly {
    readonly value: HeightModeId;
    readonly label: string;
}[] = HEIGHT_MODE_ENTRIES.map(({ id, label }) => ({ value: id, label }));
