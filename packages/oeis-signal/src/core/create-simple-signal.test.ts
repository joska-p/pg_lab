import { describe, expect, it } from 'vite-plus/test';

import { createSimpleSignal } from './create-simple-signal';

describe('createSimpleSignal', () => {
    it('yields the sequence terms one at a time', () => {
        const signal = createSimpleSignal((n) => n * 10, { maxTerms: 3 });

        expect(signal.next()).toEqual({ value: 0, done: false });
        expect(signal.next()).toEqual({ value: 10, done: false });
        expect(signal.next()).toEqual({ value: 20, done: false });
    });

    it('reports done once the budget is exhausted', () => {
        const signal = createSimpleSignal((n) => n, { maxTerms: 2 });

        signal.next();
        signal.next();

        expect(signal.next()).toEqual({ value: undefined, done: true });
        expect(signal.produced).toBe(2);
    });

    it('takes at most the remaining budget', () => {
        const signal = createSimpleSignal((n) => n, { maxTerms: 5 });

        signal.next();

        expect(signal.take(10)).toEqual([1, 2, 3, 4]);
        expect(signal.produced).toBe(5);
    });

    it('takes a requested count from a fresh signal', () => {
        const signal = createSimpleSignal((n) => n + 1, { maxTerms: 10 });

        expect(signal.take(3)).toEqual([1, 2, 3]);
        expect(signal.produced).toBe(3);
    });
});
