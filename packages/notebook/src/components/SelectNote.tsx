import { Select } from '@repo/ui/components/Select';

import { noteOptions } from '../notes/registry';
import { useNoteId, setNoteId } from '../stores/appStore';

export function SelectNote() {
    const noteId = useNoteId();

    return (
        <Select
            label="Choose an experiment"
            options={noteOptions}
            onValueChange={setNoteId}
            value={noteId}
        />
    );
}
