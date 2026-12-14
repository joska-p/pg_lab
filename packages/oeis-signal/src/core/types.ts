export interface Budget {
    maxTerms: number;
}

/** A stream of the terms of a Sequence, consumed one term at a time. */
export interface Signal {
    next: () => IteratorResult<number>;

    take: (count: number) => number[];

    readonly produced: number;
}

/** An OEIS integer sequence definition that produces a Signal within a term budget. */
export interface Sequence {
    readonly id: string;
    readonly name: string;
    readonly description: string;

    createSignal: (budget: Budget) => Signal;
}
