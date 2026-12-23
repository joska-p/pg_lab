import type { MouseEvent, ReactNode } from 'react';

import type { ScenarioEntryId } from '../../registry';
import { setScenarioId } from '../../store';
import { useClassroomNavigation } from '../navigation';
import type { ClassroomDocumentId } from '../types';

interface ClassroomLinkProps {
    readonly to: ClassroomDocumentId;
    readonly hash?: string;
    readonly children: ReactNode;
}

export function ClassroomLink({ to, hash, children }: ClassroomLinkProps) {
    const { openDocument } = useClassroomNavigation();
    const href = `#${to}${hash === undefined ? '' : `#${hash}`}`;

    const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();
        openDocument(to, hash);
    };

    return (
        <a href={href} onClick={handleClick}>
            {children}
        </a>
    );
}

interface ExerciseLinkProps {
    readonly exerciseId: ScenarioEntryId;
    readonly children: ReactNode;
}

export function ExerciseLink({ exerciseId, children }: ExerciseLinkProps) {
    return (
        <button
            type="button"
            className="classroom-link-button"
            onClick={() => setScenarioId(exerciseId)}
        >
            {children}
        </button>
    );
}
