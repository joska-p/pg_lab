import { SelectNote } from './components/SelectNote';
import { getNoteEntry } from './notes/registry';
import { useNoteId } from './stores/appStore';

export function Experiment() {
    const noteId = useNoteId();
    const { Note } = getNoteEntry(noteId);

    return <Note selector={<SelectNote />} />;
}
