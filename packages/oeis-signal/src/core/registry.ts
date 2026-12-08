import { naturalsSequence } from '../sequences/naturals';
import type { Sequence } from './types';

const SEQUENCES = [naturalsSequence] as const satisfies readonly Sequence[];

export type SequenceId = (typeof SEQUENCES)[number]['id'];

const sequenceById = new Map<string, Sequence>(
    SEQUENCES.map((sequence): [string, Sequence] => [sequence.id, sequence]),
);

export function getSequence(id: SequenceId): Sequence {
    const sequence = sequenceById.get(id);

    if (!sequence) {
        throw new Error(`Unknown sequence: ${id}`);
    }

    return sequence;
}
