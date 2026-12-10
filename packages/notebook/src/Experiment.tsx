import { ExperimentWrapper } from '@repo/ui/components/ExperimentWrapper';

import { SelectNote } from './components/SelectNote';
import { getNoteEntry } from './notes/registry';
import { useNoteId } from './stores/appStore';

export function Experiment() {
    const noteId = useNoteId();
    const { Note } = getNoteEntry(noteId);

    return (
        <ExperimentWrapper>
            <Note selector={<SelectNote />} />
        </ExperimentWrapper>
    );
}
