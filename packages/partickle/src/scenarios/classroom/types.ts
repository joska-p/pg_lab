import type { ComponentType } from 'react';

import type { ScenarioEntryId } from '../registry';

export const CLASSROOM_GROUP_ORDER = ['lessons', 'reference'] as const;

export type ClassroomDocumentGroup = (typeof CLASSROOM_GROUP_ORDER)[number];

export type ClassroomDocumentId =
    | 'lesson01'
    | 'lesson02'
    | 'lesson03'
    | 'lesson04'
    | 'lesson05'
    | 'lesson06'
    | 'lesson07'
    | 'lesson08'
    | 'lesson09'
    | 'lesson10'
    | 'lesson11'
    | 'reference/particle-anatomy'
    | 'reference/emitter-and-population'
    | 'reference/forces-and-drag'
    | 'reference/color-and-blending'
    | 'reference/sprites-and-offscreen'
    | 'reference/emitters-and-presets'
    | 'reference/react-facade'
    | 'reference/webgl-renderer'
    | 'reference/gpu-simulation'
    | 'reference/force-fields'
    | 'reference/trails-and-debug';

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
};
