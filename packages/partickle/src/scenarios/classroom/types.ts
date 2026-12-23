import type { ComponentType } from 'react';

import type { ScenarioEntryId } from '../registry';

export const CLASSROOM_GROUP_ORDER = ['lessons', 'reference', 'notes'] as const;

export type ClassroomDocumentGroup = (typeof CLASSROOM_GROUP_ORDER)[number];

export type ClassroomDocumentId =
    | 'lesson01'
    | 'lesson02'
    | 'lesson03'
    | 'reference/particle-anatomy'
    | 'reference/emitter-and-population'
    | 'reference/forces-and-drag'
    | 'notes/mission'
    | 'notes/notes'
    | 'notes/resources'
    | 'notes/learning-record-01'
    | 'notes/learning-record-02'
    | 'notes/learning-record-03';

export interface ClassroomDocument {
    readonly id: ClassroomDocumentId;
    readonly title: string;
    readonly group: ClassroomDocumentGroup;
    readonly Component: ComponentType;
    readonly exerciseScenarioId?: ScenarioEntryId;
}

export const CLASSROOM_GROUP_LABELS: Record<ClassroomDocumentGroup, string> = {
    lessons: 'Parcours',
    reference: 'Références',
    notes: 'Carnet de bord',
};
