import type { ComponentType } from 'react';

import type { ScenarioEntryId } from '../registry';
import { Lesson01 } from './lessons/Lesson01';
import { Lesson02 } from './lessons/Lesson02';
import { Lesson03 } from './lessons/Lesson03';
import { AgentNotes } from './notes/AgentNotes';
import { LearningRecord01 } from './notes/LearningRecord01';
import { LearningRecord02 } from './notes/LearningRecord02';
import { LearningRecord03 } from './notes/LearningRecord03';
import { Mission } from './notes/Mission';
import { Resources } from './notes/Resources';
import { EmitterAndPopulation } from './references/EmitterAndPopulation';
import { ForcesAndDrag } from './references/ForcesAndDrag';
import { ParticleAnatomy } from './references/ParticleAnatomy';
import type { ClassroomDocument, ClassroomDocumentId, ClassroomDocumentGroup } from './types';

interface ClassroomDocumentDefinition {
    readonly id: ClassroomDocumentId;
    readonly title: string;
    readonly group: ClassroomDocumentGroup;
    readonly Component: ComponentType;
    readonly exerciseScenarioId?: ScenarioEntryId;
}

export const CLASSROOM_DOCUMENTS = [
    {
        id: 'lesson01',
        title: 'Leçon 01 — Une particule, trois équations',
        group: 'lessons',
        Component: Lesson01,
        exerciseScenarioId: 'exercise01',
    },
    {
        id: 'lesson02',
        title: 'Leçon 02 — Une particule devient une foule',
        group: 'lessons',
        Component: Lesson02,
        exerciseScenarioId: 'exercise02',
    },
    {
        id: 'lesson03',
        title: 'Leçon 03 — La traînée freine la vitesse',
        group: 'lessons',
        Component: Lesson03,
        exerciseScenarioId: 'exercise03',
    },
    {
        id: 'reference/particle-anatomy',
        title: "Anatomie d'une particule",
        group: 'reference',
        Component: ParticleAnatomy,
    },
    {
        id: 'reference/emitter-and-population',
        title: 'Émetteur & population',
        group: 'reference',
        Component: EmitterAndPopulation,
    },
    {
        id: 'reference/forces-and-drag',
        title: 'Forces & traînée',
        group: 'reference',
        Component: ForcesAndDrag,
    },
    {
        id: 'notes/mission',
        title: 'Mission',
        group: 'notes',
        Component: Mission,
    },
    {
        id: 'notes/notes',
        title: 'Notes de suivi',
        group: 'notes',
        Component: AgentNotes,
    },
    {
        id: 'notes/resources',
        title: 'Ressources',
        group: 'notes',
        Component: Resources,
    },
    {
        id: 'notes/learning-record-01',
        title: 'Journal 01 — Point de départ',
        group: 'notes',
        Component: LearningRecord01,
    },
    {
        id: 'notes/learning-record-02',
        title: 'Journal 02 — Leçon 01 terminée',
        group: 'notes',
        Component: LearningRecord02,
    },
    {
        id: 'notes/learning-record-03',
        title: 'Journal 03 — Leçon 02, scénarios et noyau',
        group: 'notes',
        Component: LearningRecord03,
    },
] as const satisfies readonly ClassroomDocumentDefinition[];

const documentById = new Map<string, ClassroomDocument>(
    CLASSROOM_DOCUMENTS.map((document) => [document.id, document]),
);

export function findClassroomDocument(id: string): ClassroomDocument | undefined {
    return documentById.get(id);
}

export function getClassroomDocumentsInGroup(
    group: ClassroomDocumentGroup,
): readonly ClassroomDocument[] {
    return CLASSROOM_DOCUMENTS.filter((document) => document.group === group);
}
