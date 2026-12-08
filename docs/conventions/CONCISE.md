# Coding Conventions — Concise Reference

High-density reference for agents and experienced engineers. Preferences, not doctrine: if a rule hurts clarity, favor clarity.
Priority on conflict: **Principles > Conventions > Patterns > Current choices** ([priority](README.md#0-priority)).
For full rationale and examples, follow the links on each rule or browse [README.md](README.md).

---

## 1. Core Design Principles

- **Accept less, promise more**: accept loosest input (`Iterable<T>`), return strongest honest type; use branded types only when a real boundary establishes the invariant ([details](01-principles.md#11-accept-less-promise-more)).
- **Functional core / imperative shell**: keep domain, simulation, and rendering math pure with explicit inputs; the shell owns `Date.now()`, `performance.now()`, `Math.random()`, DOM/Canvas/WebGL, `requestAnimationFrame`, and I/O ([core](01-principles.md#12-keep-the-core-honest), [rendering](04-core-and-rendering.md#61-rendering-follows-core--shell)).
- **Explicit ownership & single source of truth**: separate _ownership_ (state + lifecycle), _reachability_, _observation_, and _lifecycle control_. Never duplicate mutable state just to observe it; derive instead of storing ([ownership](01-principles.md#13-make-ownership-explicit), [truth](03-state-and-reactivity.md#33-one-source-of-truth)).
- **Hide implementation boundaries**: expose capabilities (`simulation.advance(dt)`), not internal objects ([details](01-principles.md#14-hide-implementation-boundaries)).
- **YAGNI**: add files, layers, helpers, patterns, or proof tokens only to solve an existing problem ([principles](01-principles.md#15-add-indirection-only-when-it-solves-a-problem), [patterns](07-patterns-and-project-choices.md#11-patterns)).
- **Honest failures**: return typed outcomes for expected domain failures; `throw` for unexpected/exceptional failures; make invalid states unrepresentable when simpler ([errors](06-errors-and-performance.md#8-errors-and-invalid-states)).
- **Performance**: correctness first; throttle/debounce high-frequency DOM events; use deterministic React keys; no speculative optimization ([performance](06-errors-and-performance.md#10-performance)).

---

## 2. TypeScript & `noUncheckedIndexedAccess`

Full guide: [noUncheckedIndexedAccess.md](noUncheckedIndexedAccess.md).

- **Iterate, don't index**: `for...of` or `for (const [i, x] of arr.entries())`; handle missing parallel elements explicitly.
- **Model absence honestly**: use `Record<'a' | 'b', T>`, tuples for fixed lengths, `prop?: T`, or `Map<K, V>` for dynamic keys. Never invent dummy fallbacks (`""`, `0`, `false`) to silence TS.
- **Explicit narrowing**: extract `const x = arr[0]; if (x === undefined) ...`; avoid `!` and `as T` (confine unavoidable assertions to boundaries with a comment).
- **Static registries**: declare `const ENTRIES = [...] as const satisfies readonly Def[];`, derive `type Entry = (typeof ENTRIES)[number]` and `type EntryId = Entry['id']`, build a `Map<string, Entry>` for lookup, and export derived types from the registry file.
- **No `Object.keys(obj) as (keyof typeof obj)[]`**.

---

## 3. Naming & Vocabulary

Full tables & rules: [02-typescript.md](02-typescript.md#21-naming).

- **One concept, one word**: no synonyms for existing concepts; update `docs/GLOSSARY.md` when introducing/renaming domain terms (rename all layers in one change, no aliases).
- **Acronyms as words**: `Id`, `Url`, `Api`, `Http`, `Json`, `Html`, `Css`, `Svg`, `Pdf`, `Uuid`, `Ui`, `Db`, `Ms` (never `userID`, `JSONParser`).
- **Banned vague names**: `data`, `info`, `manager`, `helper`, `util`, `common`, `base`, `handle`. No `I`/`T`/`_` prefixes or `Impl` suffix.
- **Casing**: `camelCase` (values, functions, hooks, derived maps, live singletons, module files), `PascalCase` (types, interfaces, classes, brands, React components & their `.tsx` files), `SCREAMING_SNAKE_CASE` (module constants, static `CONFIG`, id arrays, static `as const` registries).
- **`interface` vs `type`**: `interface` for extensible object contracts; `type` for unions, intersections, mapped/function types, tuples, branded primitives.
- **Units & counts**: plural nouns for collections (`rows`), `*Count` for counts (`cellCount`), unit suffixes on raw numbers (`timeoutMs`) unless typed (`DurationSeconds`).
- **Booleans**: `is`/`has`/`can`/`should`/`needs` predicates; positive state (`isReady`, not `isNotReady`).

| Type suffixes                   | Meaning                                                 |
| ------------------------------- | ------------------------------------------------------- |
| `*Input`                        | Untrusted boundary shape before validation/repair       |
| `*Data`                         | Plain serializable DTO (file/IPC/storage)               |
| `*Options` / `*Config`          | Optional call args / required construction config       |
| `*Settings` / `*State`          | Persisted user prefs / internal store state             |
| `*View` / `*Summary` / `*Model` | Display projection / derived description / domain model |
| `*Id`                           | Opaque registry key (not every string union)            |

| Function prefixes                                | Contract                                                                                                                            |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `createX` / `fitX`                               | `createX` establishes invariant & throws; `fitX` repairs/clamps without throwing (no `make`/`new`/`build` for validating factories) |
| `parseX` / `parseXFile`                          | External unknown/text → domain (throws on malformed)                                                                                |
| `serializeX` / `serializeXFile` / `deserializeX` | Domain ↔ plain `*Data` (`File` variants = text)                                                                                     |
| `readX` / `assertX` / `checkX`                   | Internal shape check (unexported) / throw on invariant / return status/boolean                                                      |
| `getX` / `xOf` / `xCount`                        | Pure lookup / pure projection / numeric count                                                                                       |
| `isX` / `hasX` / `canX` / `shouldX` / `needsX`   | Pure boolean predicate                                                                                                              |
| `setX` / `patchX` / `toggleX`                    | State write (also `onX` props, `handleX` handlers, `useX` hooks)                                                                    |
| `drawX` / `sampleX` / `stepX`                    | Consumes RNG (`choose` = decision)                                                                                                  |
| `buildX` / `assembleX` / `computeX` / `deriveX`  | Pure construction / composition / calculation                                                                                       |
| `loadX` / `saveX` / `initX` / `renderX`          | I/O boundary / one-time setup / GPU-pixel output                                                                                    |

No `Async` suffix on async functions (`*Sync` only when a sync twin genuinely coexists).

---

## 4. Functions, Comments & File Structure

- **Functions**: one coherent operation, **one level of abstraction per function** (orchestrators call named steps; leaf functions do mechanics; don't extract same-level 1-line helpers) ([functions](02-typescript.md#22-functions), [abstraction](02-typescript.md#23-one-level-of-abstraction-per-function)).
- **Comments**: code should read without comments. Write comments only for **why** (non-obvious constraint, business rule, workaround, past bug, trade-off) or non-redundant public JSDoc. Never keep commented-out code, _what_-restatements, or ASCII banners; refactor unclear code instead. Keep tool/legal directives (`eslint-disable`, `@ts-expect-error`, licenses) ([comments](02-typescript.md#25-comments)).
- **Files & types**: single file by default; flatten single-file subdirectories. Keep small single-file types local; move shared domain contracts (`*Data`, brands, core interfaces) or large type blocks to `types.ts` at the deepest common ancestor. Never create cross-module `index.ts` or `types.ts` barrels ([files](02-typescript.md#26-files), [structure](02-typescript.md#27-module-structure--dependency-dag)).
- **Unidirectional DAG**: `kernel (config, shared, utils) → domains → stores → components/app`. Cross-domain imports only toward the clear owner; stores never import other stores; **zero cycles** ([DAG](02-typescript.md#271-layered-dependency-direction)).

---

## 5. State, Reactivity, Lifecycle & Async

- **UI state**: `useState` for local component state; Zustand for shared UI state ([state](03-state-and-reactivity.md#31-ui-state)).
- **Live objects**: engine/clock/simulation own their state and lifecycle. Store only stable references in Zustand for reachability. Expose a change signal (e.g. version counter + `useSyncExternalStore`) from the owner; subscribe narrowly at the consuming component ([live objects](03-state-and-reactivity.md#32-live-objects), [reactivity](03-state-and-reactivity.md#4-reactivity)).
- **Store actions**: act as the impure shell (orchestrate I/O, lifecycle, store updates) and call pure domain logic ([actions](03-state-and-reactivity.md#52-actions)).
- **Lifecycle & async**: make valid transitions explicit; use proof tokens only when type-level enforcement prevents hard-to-diagnose misuse. Every async operation has an explicit owner and stale-result policy (`AbortController`, generation/version counter, or ownership check) so resolved promises never mutate disposed state or overwrite newer results ([lifecycle](05-lifecycle-and-async.md#7-lifecycle), [async](05-lifecycle-and-async.md#9-asynchronous-work)).

---

## 6. Active Project Choices

Full context: [07-patterns-and-project-choices.md](07-patterns-and-project-choices.md#12-current-project-choices).

- **Zustand**: shared UI state + live-object reachability.
- **No server-data layer**: do not add TanStack Query until a real server-data requirement exists.
- **React Compiler**: enabled via Oxc (`compiler: true`). **Do not write `useMemo`, `useCallback`, or `React.memo` by hand.** Follow Rules of React.
- **Package static assets**: never use `public/` + absolute `fetch()`. Store under `src/assets/<domain>/` and resolve lazily via `import.meta.glob(..., { query: '?url', import: 'default' })`, then `fetch()` the resolved URL.
