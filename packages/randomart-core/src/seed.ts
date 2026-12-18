declare const seedBrand: unique symbol;

/**
 * Identity of an expression: the same seed with the same grammar replays the same expression.
 *
 * Seeds are strings, not numbers. A numeric-looking seed is just a string whose characters happen
 * to be digits, so there is a single representation and one hashing path for every seed. Values are
 * trimmed before they become identity; `'42'` and `' 42 '` are the same Seed.
 */
export type Seed = string & { readonly [seedBrand]: true };

/** Maximum seed length. Stops very long pasted values from slowing down the hashing step. */
export const MAX_SEED_LENGTH = 64;

/** Attaches the `Seed` marker to a string that has already been trimmed and checked for length. */
function brandSeed(trimmed: string): Seed {
    // `Seed` is just a string with a type marker; the caller has already confirmed the value is valid.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    return trimmed as Seed;
}

/**
 * Seeds are identity, not an editing quantity: an invalid value throws instead of being repaired,
 * because a repaired seed would generate a different expression. Text input goes through
 * `parseSeed`.
 */
export function createSeed(value: string): Seed {
    const trimmed = value.trim();

    if (trimmed === '' || trimmed.length > MAX_SEED_LENGTH) {
        throw new RangeError(
            `Seed must be a non-empty string of at most ${MAX_SEED_LENGTH} characters, got "${value}"`,
        );
    }

    return brandSeed(trimmed);
}

/** Parses raw text into a seed, or `null` when it is empty or too long. */
export function parseSeed(raw: string): Seed | null {
    const trimmed = raw.trim();

    return trimmed === '' || trimmed.length > MAX_SEED_LENGTH ? null : brandSeed(trimmed);
}
