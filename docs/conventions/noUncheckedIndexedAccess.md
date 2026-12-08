[← Index](README.md)

# TypeScript — `noUncheckedIndexedAccess` & Type Robustness Guide

The goal is for types to reflect the real invariants of the program. When facing a TypeScript error, fix the data modeling first instead of bypassing the compiler.

### 1. Iterate instead of indexing

Rewrite `for (let i...)` loops reading `arr[i]` as `for...of`.

When the index is needed, use `for (const [i, x] of arr.entries())`.

For two parallel arrays, iterate one with `entries()` and explicitly handle the case where the other has no element at index `i`:

```ts
for (const [i, user] of users.entries()) {
    const score = scores[i];

    if (score === undefined) continue;

    process(user, score);
}
```

Do not assume two arrays have the same length without an explicit invariant guaranteeing it.

### 2. Type more precisely (fix the cause, not the symptom)

- **Known keys ahead of time**: prefer a key union (`Record<'a' | 'b', T>`) or an interface over `Record<string, T>`. The type then expresses the exact allowed keys.
- **Fixed-length array** (RGB colors, coordinates, etc.): use a tuple (`[number, number, number]`) rather than `number[]`.
- **Dynamic key that may genuinely be missing**: consider `Map<K, V>`. `Map.get()` returns `V | undefined`, making absence explicit.
- **Optional property**: use `prop?: T` when absence is part of the model rather than artificially making the property required.

Note: `Record<string, T>` does not guarantee that all possible keys exist. With `noUncheckedIndexedAccess`, reading by dynamic key returns `T | undefined`.

### 3. Default values, when a fallback is legitimate

```ts
const home = env['HOME'] ?? '/tmp';
const first = users.at(0) ?? fallbackUser;
const [first = 'anonymous'] = users;
```

Use a fallback only when it makes domain sense.

Do not invent dummy values (`""`, `0`, `false`) just to satisfy the compiler.

A fallback must represent an intended behavior, not hide missing data or a violated invariant.

### 4. Explicit narrowing when an element is required

Extract the element into a local variable, then check that variable (do not rely on a `.length` check; narrowing on array indexing is unreliable):

```ts
const first = xs[0];

if (first === undefined) {
    throw new Error('Empty list');
}

return first; // T
```

- If absence is a programming error, throw a clear error.
- If absence is normal, return early (`return null`, `continue`, etc.).
- Avoid non-null assertions (`!`) whenever an explicit check is possible.

### 5. Static registries: declare data, derive types

For a finite collection known ahead of time (experiments, routes, plugins, commands, etc.), prefer an explicit array of definitions:

```ts
interface Experiment<TId extends string = string> {
    readonly id: TId;
    readonly label: string;
}

export const EXPERIMENT_ENTRIES = [
    { id: 'spirale', label: 'Spirale' },
    { id: 'seed', label: 'Seed' },
    { id: 'folded-space', label: 'Folded space' },
] as const satisfies readonly Experiment[];
```

Derive types from the single source of truth:

```ts
export type ExperimentDefinition = (typeof EXPERIMENT_ENTRIES)[number];
export type ExperimentKey = ExperimentDefinition['id'];
// => 'spirale' | 'seed' | 'folded-space'
```

Build options and other derived representations from the registry instead of maintaining synchronized lists:

```ts
export const experimentOptions = EXPERIMENT_ENTRIES.map(({ id, label }) => ({ value: id, label }));
```

**For lookup by id**, build a `Map` index:

```ts
const experimentEntryById = new Map<string, ExperimentDefinition>(
    EXPERIMENT_ENTRIES.map((experiment) => [experiment.id, experiment]),
);

export function getExperiment(id: string | undefined): ExperimentDefinition | undefined {
    return id === undefined ? undefined : experimentEntryById.get(id);
}
```

The `string` key in `Map<string, ...>` is intentional when ids come from untrusted boundaries (URLs, external params, storage) — an unknown id stays `undefined` so the caller decides how to handle it (404, fallback, etc.) without silently masking an invalid input. If callers already hold a validated `ExperimentKey` (for example via a type guard like `isExperimentKey`), `getExperiment(id: ExperimentKey): ExperimentDefinition` can return the guaranteed entry directly.

**Key principles:**

- The array is the single source of truth.
- Type unions are derived from data, never maintained manually.
- `as const` preserves literal types.
- `satisfies` checks structure without widening the inferred type.
- `Map<string, T>` suits lookups from potentially unknown external keys.
- Do not use `Object.keys(obj) as (keyof typeof obj)[]` to force typing that JavaScript does not guarantee.

### 6. Type assertions: last resort

An assertion (`as T`) does not check a value at runtime: it only tells TypeScript to trust the author.

Before using one:

1. Can the data be typed better at its source?
2. Can the type be derived from an existing definition?
3. Can an explicit runtime check be performed?
4. Can the code be restructured so the invariant is obvious?

If an assertion remains necessary, confine it to a clearly identified boundary and document the invariant justifying it.

Avoid chained assertions (`as unknown as T`) and assertions used solely to silence a compiler error.
