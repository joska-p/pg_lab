import { lazy } from 'react';
import type { ComponentType } from 'react';

import type { NoteProps } from './types';

interface NoteEntryDefinition<TId extends string = string> {
    readonly id: TId;
    readonly label: string;
    readonly Note: ComponentType<NoteProps>;
}

export const DEFAULT_NOTE_ENTRY = {
    id: 'css-animation',
    label: 'css-animation',
    Note: lazy(() =>
        import('./css-animation/Note').then((m) => ({
            default: m.Note,
        })),
    ),
} as const satisfies NoteEntryDefinition;

const NOTE_ENTRIES = [
    DEFAULT_NOTE_ENTRY,
    {
        id: 'captains-logs',
        label: 'captains-logs',
        Note: lazy(() =>
            import('./captains-logs/Note').then((m) => ({
                default: m.Note,
            })),
        ),
    },
    {
        id: 'birth-of-complexity',
        label: 'Birth of complexity',
        Note: lazy(() =>
            import('./birth-of-complexity/Note').then((m) => ({
                default: m.Note,
            })),
        ),
    },
    {
        id: 'genese',
        label: 'Genese',
        Note: lazy(() =>
            import('./genese/Note').then((m) => ({
                default: m.Note,
            })),
        ),
    },
] as const satisfies readonly NoteEntryDefinition[];

export type NoteEntry = (typeof NOTE_ENTRIES)[number];
export type NoteEntryId = NoteEntry['id'];

const noteEntryById = new Map<string, NoteEntry>(NOTE_ENTRIES.map((entry) => [entry.id, entry]));

export function getNoteEntry(id: NoteEntryId): NoteEntry {
    return noteEntryById.get(id) ?? DEFAULT_NOTE_ENTRY;
}

export const noteOptions = NOTE_ENTRIES.map(({ id, label }) => ({
    value: id,
    label,
}));
