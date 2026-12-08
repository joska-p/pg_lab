import { create } from 'zustand';

import { DEFAULT_NOTE_ENTRY } from '../notes/registry';
import type { NoteEntryId } from '../notes/registry';

interface AppStore {
    noteId: NoteEntryId;
}
const appStore = create<AppStore>(() => ({
    noteId: DEFAULT_NOTE_ENTRY.id,
}));

export function useNoteId() {
    return appStore((state) => state.noteId);
}

export function setNoteId(noteId: NoteEntryId) {
    appStore.setState({ noteId });
}
