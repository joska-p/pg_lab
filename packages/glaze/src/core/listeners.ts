type AnyListener = (...args: never[]) => void;

interface Registration<Listener extends AnyListener> {
    readonly listener: Listener;
}

/**
 * Isolated listener registry (#23): every subscription is an independent registration (even for the
 * same function), notification uses a stable round — additions wait for the next round and removal
 * before a listener's turn prevents its invocation — and every due listener runs despite earlier
 * failures.
 */
export class ListenerRegistry<Listener extends AnyListener> {
    private readonly registrations = new Set<Registration<Listener>>();

    subscribe(listener: Listener): () => void {
        const registration: Registration<Listener> = { listener };

        this.registrations.add(registration);

        return () => {
            this.registrations.delete(registration);
        };
    }

    /**
     * Runs one stable notification round. Returns the collected listener errors instead of throwing
     * so canvas-owned operations can join them into their fault episode.
     */
    notifyCollect(...args: Parameters<Listener>): Error[] {
        const errors: Error[] = [];
        const round: Registration<Listener>[] = [];

        for (const registration of this.registrations) {
            round.push(registration);
        }

        for (const registration of round) {
            if (!this.registrations.has(registration)) {
                continue;
            }

            try {
                registration.listener(...(args as never[]));
            } catch (error) {
                errors.push(error instanceof Error ? error : new Error(String(error)));
            }
        }

        return errors;
    }

    /**
     * Runs one stable notification round; after the round, throws an `AggregateError` holding every
     * listener failure. Used outside canvas-owned operations.
     */
    notify(...args: Parameters<Listener>): void {
        const errors = this.notifyCollect(...args);

        if (errors.length > 0) {
            throw new AggregateError(errors, 'Listener notification failed.');
        }
    }

    clear(): void {
        this.registrations.clear();
    }
}
