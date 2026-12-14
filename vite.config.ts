import { defineConfig } from 'vite-plus';
import type { OxlintOverride } from 'vite-plus/lint';
import { configDefaults } from 'vite-plus/test/config';

const baseLint = {
    rules: {
        // Repo / tooling
        // ─────────────────────────────────────────────
        'local/no-type-barrel': 'error',
        'vite-plus/prefer-vite-plus-imports': 'error',

        // ─────────────────────────────────────────────
        // General correctness
        // ─────────────────────────────────────────────

        'oxc/branches-sharing-code': 'error',
        'no-use-before-define': ['error', { functions: true, classes: true, variables: true }],

        // Shadowing hides an outer binding and invites stale reads.
        'eslint/no-shadow': 'error',

        // A bare `new` discards the instance; assign or compare it instead.
        'eslint/no-new': 'error',

        // Redundant with TypeScript: name resolution against the DOM/Node lib
        // typings already reports every undefined name; configuring globals
        // would duplicate lib types. Nursery rule, pin to current behavior.
        'eslint/no-undef': 'off',

        // A ternary returning `true`/`false` from an already-boolean condition
        // is just the condition (or its negation): use it directly.
        'eslint/no-unneeded-ternary': 'error',

        // A `.then` callback that returns nothing silently feeds `undefined`
        // to the next link. Return explicitly, even when the chain is terminal.
        'promise/always-return': 'error',

        // Registry `load` functions return `import()` directly (no await),
        // so forcing `async` adds nothing; `promise/always-return` covers
        // actual missing returns on `.then` chains.
        'typescript/promise-function-async': 'off',

        // Duplicates `promise/always-return: 'error'` (explicit return on
        // every `.then` path); one owner for the missing-return rule.
        'promise/catch-or-return': 'off',

        // ─────────────────────────────────────────────
        // Modules / architecture
        // ─────────────────────────────────────────────

        'import/no-cycle': 'error',
        'import/no-default-export': 'error',
        'import/no-duplicates': 'error',
        'import/no-unassigned-import': [
            'error',
            { allow: ['**/*.css', '@testing-library/jest-dom/*'] },
        ],
        'import/export': 'error',

        // ─────────────────────────────────────────────
        // Style — syntax / idioms
        // ─────────────────────────────────────────────

        // Require explicit block scope.
        'eslint/curly': 'error',

        // Prefer concise object property syntax.
        'eslint/object-shorthand': 'error',

        // One binding declaration per statement.
        'eslint/one-var': ['error', 'never'],

        // Prefer lexical callbacks.
        'eslint/prefer-arrow-callback': 'error',

        // Prefer immutable bindings.
        'eslint/prefer-const': 'error',

        // Prefer modern numeric syntax.
        'eslint/prefer-exponentiation-operator': 'error',
        'eslint/prefer-numeric-literals': 'error',

        // Prefer modern object APIs / syntax.
        'eslint/prefer-object-has-own': 'error',
        'eslint/prefer-object-spread': 'error',

        // Prefer template literals for interpolation.
        'eslint/prefer-template': 'error',

        // Prefer modern, compact syntax.
        'unicorn/prefer-bigint-literals': 'error',
        'unicorn/prefer-spread': 'error',
        'unicorn/prefer-optional-catch-binding': 'error',

        // A function that captures nothing from its parent scope is recreated
        // for nothing on every call or render, and yields an unstable prop
        // identity. Hoist it to module scope instead.
        'unicorn/consistent-function-scoping': 'error',

        // Keep expressions shallow.
        'unicorn/no-nested-ternary': 'error',

        // Explicit and scoped switch cases.
        'unicorn/switch-case-braces': 'error',

        // Explicit join semantics.
        'unicorn/require-array-join-separator': 'error',

        // Explicit Error construction.
        'unicorn/throw-new-error': 'error',

        // ─────────────────────────────────────────────
        // Performance
        // ─────────────────────────────────────────────

        // `await` inside a loop is intentional here: the e2e harness and
        // throttling poll run sequential I/O where each iteration depends on
        // the previous one; parallelizing would change semantics.
        'eslint/no-await-in-loop': 'off',

        // Spreading into a `map` callback is the only way to keep the
        // immutable nested update (`{ ...step, options: { ...step.options, ...patch } }`);
        // `new Map(...)` would not preserve the same update shape.
        'oxc/no-map-spread': 'off',

        // ─────────────────────────────────────────────
        // Style — platform idioms
        // ─────────────────────────────────────────────

        'unicorn/prefer-classlist-toggle': 'error',
        'unicorn/prefer-dom-node-dataset': 'error',

        // `on*` assignment silently clobbers other handlers (globals in
        // particular) and cannot be scoped or registered `once`.
        'unicorn/prefer-add-event-listener': 'error',

        'unicorn/prefer-dom-node-text-content': 'error',
        'unicorn/prefer-keyboard-event-key': 'error',
        'unicorn/prefer-negative-index': 'error',

        // ─────────────────────────────────────────────
        // Style — cleanup
        // ─────────────────────────────────────────────

        'unicorn/empty-brace-spaces': 'error',

        // `Array(n).fill(reference)` aliases every slot to one object; mutating
        // one mutates all. Use a factory (`Array.from(..., () => value)`).
        'unicorn/no-array-fill-with-reference-type': 'error',

        // Dangling underscores fake private members in JS; keep them banned.
        'eslint/no-underscore-dangle': 'error',

        // ─────────────────────────────────────────────
        // TypeScript — consistency
        // ─────────────────────────────────────────────

        'typescript/adjacent-overload-signatures': 'error',

        // React effect callbacks legitimately return `void | Destructor`. The
        // `noImplicitReturns` compiler option covers the real missing-return bugs.
        'typescript/consistent-return': 'off',

        'typescript/consistent-type-assertions': [
            'warn',
            {
                assertionStyle: 'as',
            },
        ],

        'typescript/consistent-type-definitions': 'error',

        'typescript/consistent-type-exports': 'error',

        'typescript/consistent-type-imports': [
            'error',
            {
                prefer: 'type-imports',
                fixStyle: 'separate-type-imports',
            },
        ],

        'typescript/consistent-indexed-object-style': ['error', 'record'],

        'import/consistent-type-specifier-style': ['error', 'prefer-top-level'],

        // Prefer property signatures over method signatures for consistent variance; matches
        // typescript/prefer-function-type, which prefers callable member types on interfaces.
        'typescript/method-signature-style': ['error', 'property'],

        // Enforce readonly for class members that are never reassigned.
        'typescript/prefer-readonly': 'error',

        // Enforce T[] array syntax over Array<T>.
        'typescript/array-type': ['error', { default: 'array' }],

        // Prefer RegExp#exec() over String#match() when no capturing groups are needed.
        'typescript/prefer-regexp-exec': 'error',

        // Prefer for...of loops over indexed for loops when index is only used to access array elements.
        'typescript/prefer-for-of': 'error',

        // Prefer function types for callable type declarations.
        'typescript/prefer-function-type': 'error',

        // Dynamic import chains in React.lazy / registry files are intentional lazy loading;
        // `promise/always-return` covers the missing-return risk instead.
        'promise/prefer-await-to-then': 'off',

        // Callbacks are the native API for clock subscriptions, DOM listeners and canvas
        // events; promisifying them adds indirection without benefit.
        'promise/prefer-await-to-callbacks': 'off',

        // `new Promise` is the standard way to bridge callback-based APIs (worker pool,
        // e2e harness); forcing it away adds indirection without benefit.
        'promise/avoid-new': 'off',

        // `.then(resolve, reject)` masks errors thrown by resolve; `.then().catch()` is explicit.
        'promise/prefer-catch': 'error',

        // Sync I/O is legitimate in scripts, tests, and config files; per-subtree overrides
        // handle Node/tooling paths instead of banning it everywhere.
        'node/no-sync': 'off',

        // Targets Node-style error-first callbacks; hits here are on user-provided callbacks,
        // iterator functions, and push-based subscribers — not async Node APIs.
        'node/callback-return': 'off',

        // Prefer the canonical const assertion syntax.
        'typescript/prefer-as-const': 'error',

        'typescript/no-non-null-assertion': 'error',

        // To help fix those error, read docs/conventions/noUncheckedIndexedAccess.md.
        'typescript/no-unsafe-type-assertion': 'error',

        // ─────────────────────────────────────────────
        // TypeScript — safety / unnecessary complexity
        // ─────────────────────────────────────────────

        'oxc/no-const-enum': 'error',

        // Optional chaining is used throughout (engine, DOM, WebGL results);
        // forbidding it would churn ~240 sites without preventing bugs.
        'oxc/no-optional-chaining': 'off',

        // Object rest/spread is used throughout (immutable nested updates);
        // forbidding it would churn ~140 sites without preventing bugs.
        'oxc/no-rest-spread-properties': 'off',

        // `async`/`await` is the native I/O idiom (workers, e2e harness,
        // image loaders); forbidding it would churn ~78 sites without
        // preventing bugs.
        'oxc/no-async-await': 'off',

        'typescript/no-explicit-any': 'error',
        'typescript/no-require-imports': 'error',

        // `.cjs` configs aren't linted (the `**/*.cjs` override leaves them
        // to Node), and `no-require-imports: 'error'` already bans `require`
        // in TS sources; `no-var-requires` is redundant here.
        'typescript/no-var-requires': 'off',

        'typescript/no-import-type-side-effects': 'error',

        'typescript/no-inferrable-types': 'error',

        // An empty class is structurally `{}`, so any object satisfies it;
        // give marker base classes a real (often nominal) member.
        'typescript/no-extraneous-class': 'error',

        'typescript/no-unnecessary-template-expression': 'error',
        'typescript/no-unnecessary-type-arguments': 'error',
        'typescript/no-unnecessary-type-assertion': 'error',

        // Type-aware but noisy in WebGL/DOM: null guards after `gl.create*()`
        // are runtime-necessary though the lib types them as non-null.
        'typescript/no-unnecessary-condition': 'off',

        // `geometry?.x` resolves a `poll` callback to `undefined === undefined`
        // (true) when geometry is missing, ending the poll early instead of
        // retrying — changes async test semantics, not just syntax.
        'typescript/prefer-optional-chain': 'off',

        // A conversion to the expression's own type hides what it already is.
        'typescript/no-unnecessary-type-conversion': 'error',

        'typescript/no-non-null-asserted-nullish-coalescing': 'error',

        // A structurally compatible literal is not an instance: it skips the
        // constructor and fails `instanceof`.
        'typescript/no-unsafe-class-instance-assignment': 'error',

        // ─────────────────────────────────────────────
        // TypeScript — explicitness
        // ─────────────────────────────────────────────

        'typescript/dot-notation': 'error',
        'typescript/switch-exhaustiveness-check': 'error',

        // `switch-exhaustiveness-check` already forces exhaustive switches on
        // union types; `default-case` adds nothing for them and would force
        // dead branches elsewhere.
        'eslint/default-case': 'off',

        // Module boundaries are typed through exported interfaces and registry
        // contracts (`ExperimentEntryDefinition`, etc.); annotating every
        // exported function redundantly churns ~350 signatures without adding
        // safety, so this rule is deliberately not enforced.
        'typescript/explicit-module-boundary-types': 'off',

        // Overlaps with `explicit-module-boundary-types` above; enforcing it on
        // every internal function as well would churn ~600 signatures for the
        // same boundary policy. One owner only.
        'typescript/explicit-function-return-type': 'off',

        // Default `public` is the TS convention here; annotating every member
        // would churn ~250 class sites without changing visibility or safety.
        'typescript/explicit-member-accessibility': 'off',

        // Optional UI strings, timer IDs and runtime WebGL results use idiomatic
        // truthiness guards; universal explicit comparisons would obscure them.
        'typescript/strict-boolean-expressions': 'off',

        // Void callbacks intentionally permit ignored results, including concise
        // event handlers and test instrumentation such as `() => calls.push(x)`.
        'typescript/strict-void-return': 'off',

        // WebGL parameters and worker messages enter as `unknown` at their
        // boundaries and are narrowed before use; any assignment would skip that.
        'typescript/no-unsafe-assignment': 'error',

        // Functions return only narrowed boundary values, never raw `any`
        // results from WebGL, workers or browser evaluation.
        'typescript/no-unsafe-return': 'error',

        // Member access happens only after `unknown` narrowing, e.g. reading
        // `exports` from a parsed package manifest.
        'typescript/no-unsafe-member-access': 'error',

        // Arguments are guard-checked at extraction sites before they reach
        // typed parameters such as pointer-capture ids.
        'typescript/no-unsafe-argument': 'error',

        // `??` preserves valid `0`; explicit checks stay where `0` itself is
        // the invalid sentinel that must fall back.
        'typescript/prefer-nullish-coalescing': 'error',

        // `async` is reserved for functions that actually await; synchronous
        // callbacks and PromiseOrSync hooks omit it.
        'typescript/require-await': 'error',

        // Caught values are normalized through `toError` before rethrow, so
        // only `Error` objects escape the fault boundary.
        'typescript/only-throw-error': 'error',

        // Deprecated APIs are fixed at their call sites rather than carried
        // as known-bad surface area.
        'typescript/no-deprecated': 'error',

        // Concise arrow callbacks are the prevailing idiom for events, cleanup
        // and tests; braces would add noise without changing their void contracts.
        'typescript/no-confusing-void-expression': 'off',

        // Deep `Readonly<T>` propagation across engine, DOM and React callbacks
        // would churn public signatures without preventing implementation mutation.
        'typescript/prefer-readonly-parameter-types': 'off',

        // ESLint pedantic triage

        // Conflicts with `promise/always-return` (error above), which requires
        // an explicit return on every `.then` path, terminal ones included.
        'eslint/no-useless-return': 'off',

        // The one hit was a type and a value sharing a name (`appStore`);
        // declaration merging is legal TS but obscures which namespace a
        // reference resolves to. The state interface is now `AppStoreState`.
        'eslint/no-redeclare': 'error',

        // Loose `!= null` hides whether missing means `null` or `undefined`;
        // these props are optional (`?:`), so `!== undefined` is exact
        // (`panel`, a `ReactNode`, checks both).
        'eslint/eqeqeq': 'error',

        // Positive branch first reads as the main path; negated conditions
        // bury it in the `else`. Single owner: this eslint rule.
        'eslint/no-negated-condition': 'error',

        // Duplicate of `eslint/no-negated-condition` above; one owner only.
        'unicorn/no-negated-condition': 'off',

        // A closure created inside a loop and invoked later can read a stale
        // loop variable. The one hit mutated an outer flag from a predicate;
        // the loop became `.every` with the flag local to each channel.
        'eslint/no-loop-func': 'error',

        // `undefined` is returned intentionally for absent state (getters,
        // optional UI results); TS already distinguishes missing from null.
        'eslint/no-undefined': 'off',

        // `== null` / `!= null` are already banned by `eslint/eqeqeq: 'error'`
        // above, so `no-eq-null` adds nothing further.
        'eslint/no-eq-null': 'off',

        // Graphics loops (pixel manipulation, geometry steps) rely on `++`;
        // rewriting to `for...of` would split iteration from the index math.
        'eslint/no-plusplus': 'off',

        // RNG and color-codec code rely on bit masks (`^`, `|`, `<<`, `>>>`);
        // forbidding bitwise operators would obfuscate the hash math.
        'eslint/no-bitwise': 'off',

        // Empty functions are deliberate no-op callbacks and mock methods
        // (WebGL2 mock, renderer stubs); requiring a body would add noise.
        'eslint/no-empty-function': 'off',

        // `console` is used for diagnostics at boundaries (dev logging,
        // error reporting); the Node override already keeps it off there.
        'eslint/no-console': 'off',

        // `void` is used to discard promise results intentionally (fire-and-
        // forget event handlers, non-awaited calls); banning it adds noise.
        'eslint/no-void': 'off',

        // Complements `typescript/require-await`, which misses async
        // functions that merely `return` a promise. Those wrappers (e2e
        // harness over `page.evaluate`) drop `async` instead of adding an
        // `await` that changes nothing.
        'eslint/require-await': 'error',

        // Nesting past four blocks hides the control flow that matters. The
        // two hits (Sobel convolution, exhaustive color-range sweep) became
        // named helpers instead of flattened logic.
        'eslint/max-depth': 'error',

        // All patterns parse under Unicode-aware mode (validated when adding
        // the flag); ASCII matchers keep their meaning, and invalid escapes
        // now fail loudly instead of silently changing meaning. This is the
        // shared base of the regex policy; named capture groups are triaged
        // separately in #47.
        'eslint/require-unicode-regexp': 'error',

        // End-of-line comments pin the *why* (unit, label, constraint) at the
        // point of use — form-factor rows are labelled `// H`, `// He`, …
        // Floating them above would detach labels and double the table.
        // Comment content is already policed by conventions (why only).
        'eslint/no-inline-comments': 'off',

        // No line-count cap: length is not complexity. The 20 hits include a
        // 2,246-line dataset (`features.ts`), registries and engine/test
        // files whose cohesion conventions already govern; splitting them
        // to satisfy a threshold would scatter single-owner modules.
        'eslint/max-lines': 'off',

        // No per-function line cap: conventions bound functions by one
        // level of abstraction, not by lines. The 162 hits are coherent
        // components, hooks, engines and e2e contracts; a threshold would
        // force same-level 1-line helper extraction, which conventions ban.
        'eslint/max-lines-per-function': 'off',

        // Class count per file is not a cohesion measure: the 4 hits are
        // single-owner families (glaze3d objects/materials, pipeline
        // runtime, randomart errors). Splitting them would scatter the
        // types their methods exchange.
        'eslint/max-classes-per-file': 'off',

        // Per-function cyclomatic complexity isn't the right budget here;
        // the four hits are intentional complex algorithms (histogram-
        // equalize, glyph banner, mol parser, PatternCanvas). A threshold
        // would split them at arbitrary points.
        'eslint/complexity': 'off',

        // Pure helper methods that don't touch `this` (tree traversal, light
        // resolution) are kept beside their class for cohesion; forcing
        // `this` usage or extraction would split them arbitrarily.
        'eslint/class-methods-use-this': 'off',

        // RNG state mutates its seed parameter by design (mulberry32, xorshift);
        // reassigning a local parameter is the idiomatic form here.
        'eslint/no-param-reassign': 'off',

        // JSDoc present for type-checking plain JS tooling must describe its
        // params; the 13 hits are all in tools/lint and the root
        // dependency-cruiser config.
        'jsdoc/require-param-description': 'error',

        // JSDoc present for type-checking plain JS tooling must describe its
        // return value; the 8 hits are all in tools/lint and the root
        // dependency-cruiser config.
        'jsdoc/require-returns-description': 'error',

        // TypeScript return types already state what a function returns; the
        // 161 hits would add boilerplate `@returns` restating them across
        // packages. Conventions allow comments only for the why.
        'jsdoc/require-returns': 'off',

        // TypeScript parameter types already state each parameter's contract;
        // the 145 hits would add boilerplate `@param` restating them across
        // packages. Conventions allow comments only for the why.
        'jsdoc/require-param': 'off',

        // Test conditionals here are narrowing guards, property-test
        // preconditions, failure diagnostics, or stub implementations
        // (clock, pointer capture) — never branches that skip assertions.
        // Banning them would force `expect` workarounds that TS cannot
        // narrow from in place of the throw-guards used today.
        'vitest/no-conditional-in-test': 'off',

        // Import count is not coupling: the 22 hits over the default cap of
        // 10 are registries and catalogues by design (captain's-log notes,
        // UI scenarios, pixel manipulations). Direction and cycles are
        // already enforced by `import/no-cycle` and dependency-cruiser.
        'import/max-dependencies': 'off',

        // Most hits are assertion helpers and lookup failures where plain
        // `Error` is the honest signal (unknown resource id, failed test
        // expectation); `TypeError` claims a type mismatch that did not
        // happen. The two genuine type checks keep their messages either way.
        'unicorn/prefer-type-error': 'off',

        // These are partial parses, not coercions: CSS lengths carry a `px`
        // unit `Number()` rejects, and `Number('')` is `0` where a missing
        // mol coordinate must stay `NaN` for the finite guard to reject it.
        'unicorn/prefer-number-coercion': 'off',

        // The hash functions iterate UTF-16 code units on purpose:
        // `codePointAt` changes their output for astral characters (and can
        // return `undefined`), so the seed-derived results would shift.
        'unicorn/prefer-code-point': 'off',

        // Both lookups use dynamic ids (`requireRoot(id)`, the current ARIA
        // error id): `querySelector('#' + id)` adds selector parsing and
        // CSS-escaping hazards for ids that are not valid selector fragments.
        'unicorn/prefer-query-selector': 'off',

        // `Math.hypot` is preferred but the existing `Math.sqrt(a*a+b*b)`
        // form is clearer for 2D/3D vector math at these sites.
        'unicorn/prefer-modern-math-apis': 'off',

        // `forEach` is used for side-effect loops where `for...of` adds no
        // benefit (UI render passes, store iteration); banning it churns
        // call sites without clarity.
        'unicorn/no-array-for-each': 'off',

        // `parseInt`/`parseFloat` on known numeric strings are clear enough;
        // `Number.parseInt`/`parseFloat` aliases add noise.
        'unicorn/prefer-number-properties': 'off',

        // `Array#reduce`/`reduceRight` express folds cleanly (sample folding,
        // API aggregation); rewriting to `for` loops is less clear.
        'unicorn/no-array-reduce': 'off',

        // An explicit `undefined` return or initial state says nothing the
        // missing value does not already say; bare returns and argument-free
        // `useState<T | undefined>()` keep the same types.
        'unicorn/no-useless-undefined': 'error',

        // `~~x` and `x | 0` hide a truncation; at these sites (color
        // precision, clamped bytes) `Math.trunc` is exact and says so.
        'unicorn/prefer-math-trunc': 'error',

        // A bare callback reference also receives the index and array; wrap
        // the four sites so only the element reaches the helper.
        'unicorn/no-array-callback-reference': 'error',

        // Consecutive `push` calls on the same array are one append split
        // in two; the glyph banner rules/ticks merge into a single call.
        'unicorn/prefer-single-call': 'error',

        // A bare `toFixed()` hides that the tooltip shows whole units; say
        // `toFixed(0)` so the rounding is a stated choice.
        'unicorn/require-number-to-fixed-digits-argument': 'error',

        // Fixed-width mol counts use `slice`; with positive bounds it is
        // `substring` without the legacy argument-swapping semantics.
        'unicorn/prefer-string-slice': 'error',

        // Both sites replace every occurrence (global regex or literal
        // CRLF); `replaceAll` states that intent instead of relying on
        // the `g` flag's effect on `replace`.
        'unicorn/prefer-string-replace-all': 'error',

        // Last-element access in tests reads directly as `.at(-1)` instead
        // of recomputing the final index from the length.
        'unicorn/prefer-at': 'error',

        // `Blob.text()` replaces the FileReader event plumbing for the
        // dropped-file read; rejection takes the former error branch.
        'unicorn/prefer-blob-reading-methods': 'error',

        // The canvas mock only reads its default rect, so a named module
        // constant replaces the per-call object literal default.
        'unicorn/no-object-as-default-parameter': 'error',

        // The light-collection branches nest a lone inner `if` repeating
        // the unseen guard; fold it into the branch condition.
        'unicorn/no-lonely-if': 'error',

        // Bare `Array(n)` reads as a call; the one site builds its array
        // with `Array.from({ length })`, which `no-new-array` also prefers
        // over `new Array(n)`.
        'unicorn/new-for-builtins': 'error',

        // `!array.length` hides the empty test; `length === 0` states it
        // (the `strict-boolean-expressions` off above covers the rest).
        'unicorn/explicit-length-check': 'error',

        // A block whose only statement is a `return` hides the returned
        // value behind braces; the concise body states it after `=>`.
        // Cleanup blocks with real statements keep theirs.
        'eslint/arrow-body-style': 'error',

        // Chained assignment (`a = b = value`, `let t = (seed += x)`)
        // hides which binding owns the update; the five RNG/path sites
        // now assign each name on its own statement, same values.
        'eslint/no-multi-assign': 'error',

        // Positional groups (`match[1]`) break silently when a group is
        // added; named groups read at the use site and fail loudly on a
        // rename. The ten hits now name their groups (uniform decl, hex
        // color, SVG path command, fps sample) and read `match.groups`.
        'eslint/prefer-named-capture-group': 'error',

        // `${…}` inside a plain string never interpolates; the one hit
        // was a skill-template comment naming a regex root, reworded.
        // A real placeholder must be a template literal or it is a bug.
        'eslint/no-template-curly-in-string': 'error',

        // Member access keeps the source visible (`const gl = this.gl`,
        // `const x = rotation.x`) and greppable; the rule cannot tell a
        // multi-field declaration worth grouping from a singleton, and
        // its autofix splits `x/y/z/w` into four one-field statements.
        // Array reads also stay indexed: `const [, , bond]` hides the
        // slot, and index access pairs with the explicit-undefined
        // handling `noUncheckedIndexedAccess` requires. Grouped
        // destructuring is already used where it pays.
        'eslint/prefer-destructuring': 'off',

        // Literals here are data, not disguised constants: the ML dataset
        // carries ~640 feature values and color/WebGL tests pin matrices
        // and channel values as fixtures. Naming every literal would
        // scatter datasets into constant registries that say less.
        'eslint/no-magic-numbers': 'off',

        // Key order in registries, configs and serialized objects is
        // often deliberate (read order, wire order, grouping);
        // alphabetizing ~1,958 literals churns them for zero correctness
        // gain. The formatter does not sort keys either.
        'eslint/sort-keys': 'off',

        // Short names are the domain vocabulary here: `x/y/z/w`
        // coordinates, `r/g/b` channels, `i` indices. A minimum-length
        // rule would force longer synonyms that say less at the use site.
        'eslint/id-length': 'off',

        // Both forms are idiomatic here: named top-level operations are
        // declarations (hoisting, named stack traces), arrows are the
        // callback/assigned-value idiom. Forcing one style churns ~1,000
        // sites for no stated benefit.
        'eslint/func-style': 'off',

        // The formatter owns import order (`fmt.sortImports: true`
        // below); this rule would re-sort members a second way and
        // fight the formatter's output on ~802 import blocks.
        'eslint/sort-imports': 'off',

        // A ternary is the expression idiom for a two-way value pick;
        // banning it forces `let` + statement or helper extraction.
        // Nesting is already capped by `unicorn/no-nested-ternary`.
        'eslint/no-ternary': 'off',

        // Statement count is not complexity (same reasoning as the
        // `max-lines` offs above): orchestrators and e2e/test contracts
        // are legitimately long, and conventions bound functions by one
        // level of abstraction, not by a statement threshold.
        'eslint/max-statements': 'off',

        // The older French comments in this config must stay
        // untranslated, and lowercase formula/label/unit comments are
        // deliberate in code. Capitalizing ~334 comments would translate
        // prose for a lint rule; content is policed by conventions (why).
        'eslint/capitalized-comments': 'off',

        // Duplicate of `import/no-duplicates` (error above): one owner
        // for merged imports.
        'eslint/no-duplicate-imports': 'off',

        // Guard `continue`s keep loop bodies flat; banning them forces
        // nested `if`s, which fights `eslint/max-depth` (error above).
        // The 45 hits are early-skip guards in generators/render loops.
        'eslint/no-continue': 'off',

        // Several signatures mirror WebGL/DOM APIs that cannot drop
        // parameters (the glaze mock's `uniform*` methods), and pixel
        // kernels take coordinates, buffer and dimensions as separate
        // honest values. No arbitrary cap (cf. `max-lines` above);
        // options objects are already preferred at public boundaries.
        'eslint/max-params': 'off',

        // Several sites cannot initialize honestly: branch-assigned
        // values (resize targets, uniform values) would need dummy
        // defaults that conventions ban, and try/catch captures would
        // need widened `| undefined` locals. Declare-then-assign is
        // flow-checked by TypeScript.
        'eslint/init-declarations': 'off',

        // Style — import/export rules (#43)

        // Directly contradicts the named-export convention:
        // `import/no-default-export` (error above) already bans the
        // alternative this rule would force on all 1,106 hits.
        'import/no-named-export': 'off',

        // One consolidated `export { … }` block would detach every export
        // from its colocated definition (types, registries and helpers in
        // reading order, e.g. randomart-core `grammar.ts`); the 634 hits
        // are that interleaving, with no correctness gain.
        'import/group-exports': 'off',

        // Same conflict from the other side: single-export files use a
        // named export by convention, and `import/no-default-export`
        // (error above) bans the default export this rule demands.
        'import/prefer-default-export': 'off',

        // Exports stay colocated with their definitions (types before the
        // functions that use them, registries beside their entries);
        // moving all 242 hits to a bottom block would split that reading
        // order for no correctness gain — placement is not semantics here.
        'import/exports-last': 'off',

        // 85 of the 91 hits are `import * as stylex` — StyleX exposes a
        // namespaced, compiler-facing API (`stylex.create`, …); the rest
        // are the `three` and `fast-check` namespaces. This rule cannot
        // allowlist source modules, so namespaces stay allowed, period.
        'import/no-namespace': 'off',

        // Browser packages must not import Node builtins; the 15 hits are
        // all Node contexts (tests spawning/reading, e2e harnesses,
        // tools/config, the `.cjs` config, one tsx build script), which
        // get targeted `off` overrides below.
        'import/no-nodejs-modules': 'error',

        // `.cjs` config files legitimately use `require`/`module.exports`;
        // enforcing ESM here would break Node tooling configs. Already
        // covered by the `**/*.cjs` override below, which leaves this
        // rule off for them.
        'import/no-commonjs': 'off',

        // `.cjs` files are CommonJS and cannot be unambiguously marked as
        // ES modules without breaking `require`/`module.exports`; the
        // rule would flag both config files for no gain.
        'import/unambiguous': 'off',

        // The named-export convention governs this repo; `node:*` imports
        // use named bindings (`import { join } from 'node:path'`).
        // Default imports would be inconsistent with that convention on
        // all 2 hits.
        'unicorn/import-style': 'off',

        // No path aliases exist in this monorepo (no `tsconfig` `paths`),
        // and package layout nests several directories deep. Converting
        // 752 parent-relative imports to package specifiers would require
        // an alias strategy that does not exist yet, so the rule stays off
        // until aliases are introduced.
        'import/no-relative-parent-imports': 'off',

        // The formatter does not insert this blank line (both hits
        // survived `fmt`), so lint owns the import/code separation.
        'import/newline-after-import': 'error',

        // All 6 hits are type-only re-exports, and 4 of the 6 names are
        // also used locally (e.g. `Step` in pixel `process-image.ts`);
        // those would need the name stated twice — an import for local
        // use plus a separate `export … from`. Types are erased, so
        // there is no runtime import-then-export round trip to remove.
        'unicorn/prefer-export-from': 'off',

        // Style — unicorn rules (#44)

        // The 544 hits are mostly identifiers and fixtures, not
        // quantities: 320 are the ML dataset's `student_id` timestamps
        // (`1663053145814`) and most of the rest are test constants.
        // Grouping them (`1_663_053_145_814`) misreads ids as amounts
        // and churns data files for no readability gain.
        'unicorn/numeric-separators-style': 'off',

        // `null` is what the platform hands us: DOM/WebGL APIs return it
        // (`gl.get*`, canvas contexts), React renders/refs use it
        // (`useRef(null)`, `children` nulls) and engine state guards on
        // the absent pointer. Forcing `undefined` would contort every
        // boundary; the 345 hits are those contracts.
        'unicorn/no-null': 'off',

        // Conventions prescribe PascalCase component/type files and
        // camelCase module files. Kebab-case has no convention status
        // but is grandfathered tree-wide: 65 existing files use it
        // (pixel manipulation slugs like `gaussian-blur.ts`, dated
        // notebook logs `stardate-2026-*.tsx`, tools entry points like
        // `worker-pool`); renaming them is out of this ticket's scope,
        // and per-subtree overrides for 28 scattered files would be
        // shotgun surgery. The rule still rejects snake_case and
        // SCREAMING_SNAKE files; drop kebab-case once they are renamed.
        'unicorn/filename-case': [
            'error',
            {
                cases: {
                    camelCase: true,
                    pascalCase: true,
                    kebabCase: true,
                },
            },
        ],

        // The formatter owns hex case and normalizes to lowercase; this
        // rule's only demand (uppercase) would fight `fmt` on all 94
        // hits, and this oxlint build accepts no option to pin the
        // formatter's lowercase instead. One owner: the formatter.
        'unicorn/number-literal-case': 'off',

        // `window`/`self` name the target environment on purpose: half
        // the 46 hits are Playwright page-context contracts in glaze
        // e2e (`window.glazeE4…` installed/read back across the
        // boundary), the rest are browser UI (`window.matchMedia`,
        // storage listeners) and worker `self` handlers. `globalThis`
        // would erase that signal for no semantic gain.
        'unicorn/prefer-global-this': 'off',

        // Call nesting here is declarative data building, not tangled
        // logic: 15 of the 28 hits are the identical React bootstrap
        // (`createElement(Provider, null, createElement(App))`) in
        // every package `main.ts`, the rest are fast-check builders
        // and composed `Math` bounds. Extracting named intermediates
        // would scatter one-liners across 25 files.
        'unicorn/max-nested-calls': 'off',

        // `1.0`/`0.0` carry no float-ness in JS: slider bounds, store
        // defaults and LUT keys read the same without the dead
        // fraction. The 14 hits are mechanical removals.
        'unicorn/no-zero-fractions': 'error',

        // Caught values are `unknown`, and most sites immediately narrow
        // or log them; one name (`error`) keeps the narrowing idiom
        // greppable. TryItOut's former `error` state is now
        // `errorMessage` so its catch block can use `error` plainly.
        'unicorn/catch-error-name': 'error',

        // Two of the 3 hits are Vite worker URLs
        // (`new Worker(new URL('./pipeline.worker', import.meta.url))`):
        // the `./` form is the pattern Vite's transform recognizes and
        // rewrites. Dropping it risks silently unbundling workers.
        'unicorn/relative-url-style': 'off',

        // Assignments of a two-way pick are expression-shaped; the one
        // hit (webgl2Mock method table) assigns a wrapped function or
        // the raw implementation. This complements, not contradicts,
        // the `eslint/no-ternary` off above: ternaries stay allowed,
        // and branchy assignment takes the ternary form.
        'unicorn/prefer-ternary': 'error',

        // The sole hit is deliberate: `throughJson` in randomart-core
        // `tree.test.ts` tests the real serialize → JSON boundary →
        // deserialize persistence path. `structuredClone` would stop
        // testing that boundary, which is the point of the helper.
        'unicorn/prefer-structured-clone': 'off',

        // Escaped replacement strings read literally in `String.raw`
        // instead of counting backslashes; the sole hit is the
        // dependency-cruiser pattern builder (`'\\$&'` → `` `\$&` ``).
        'unicorn/prefer-string-raw': 'error',

        // `GlazeFault` is the domain term (a contained canvas-owned
        // failure, alongside `GlazeFaultPhase` and `toGlazeFault`), and
        // its `this.name` already matches the class. Renaming to
        // `GlazeFaultError` to satisfy the suffix would churn 44 uses
        // and desync the fault vocabulary.
        'unicorn/custom-error-definition': 'off',

        // `indexOf` results are compared against the `-1` sentinel they
        // actually return (`!== -1` = found); the sole hit is the
        // engine unsubscribe path, where the index is then spliced.
        'unicorn/consistent-existence-index-check': 'error',

        // ─────────────────────────────────────────────
        // Style — Vitest rules (#46)
        // ─────────────────────────────────────────────

        // The padding trio overlaps; blank-line ownership stays at
        // test-block level only (`padding-around-test-blocks` below).
        // 522 inserted blank lines across 56 test files is formatting
        // churn the dense house style does not need.
        'vitest/padding-around-all': 'off',

        // Subsumed by `padding-around-all` (same 521 sites): padding
        // stays owned at test-block level only, one decision for the trio.
        'vitest/padding-around-expect-groups': 'off',

        // Would prepend ~444 ceremonial `expect.assertions(n)` calls;
        // test bodies already fail loudly when their assertions do not run.
        'vitest/prefer-expect-assertions': 'off',

        // `toStrictEqual` adds prototype and undefined-key identity the
        // structural fixtures do not intend (engine objects are class
        // instances compared to literals); `toEqual` stays the single
        // deep-equality owner.
        'vitest/prefer-strict-equal': 'off',

        // Assertion count is not density to cap (cf. the `max-lines`
        // offs): behavior tests deliberately verify a full draw or
        // upload sequence in one body.
        'vitest/max-expects': 'off',

        // No vitest globals are configured: tests import `describe`,
        // `it` and `expect` explicitly from `vite-plus/test`, which this
        // rule would ban outright.
        'vitest/no-importing-vitest-globals': 'off',

        // `toBe(true)` is the stronger assertion for typed boolean state
        // (`isPressed`, `isRunning`); `toBeTruthy` would accept any truthy
        // value and weaken the check.
        'vitest/prefer-to-be-truthy': 'off',

        // String titles are deliberate test vocabulary; passing the
        // function reference would re-derive titles (and snapshot keys)
        // from `Function.name`, which memo/forwardRef wrappers erase.
        'vitest/prefer-describe-function-title': 'off',

        // Same reasoning as `prefer-to-be-truthy` above: `toBe(false)`
        // keeps the assertion exact for typed boolean state.
        'vitest/prefer-to-be-falsy': 'off',

        // Titles open with the PascalCase name of the unit under test
        // (`PipelineRuntime`, `EngineStore`); rewording ~45 titles to
        // dodge their own subject buys nothing.
        'vitest/prefer-lowercase-title': 'off',

        // `toHaveBeenCalledOnce()` states the one-call contract without
        // a count literal; all 42 sites converted.
        'vitest/prefer-called-once': 'error',
        'vitest/prefer-called-times': 'off',

        // Shared `beforeEach`/`afterEach` (cleanup, store resets) across
        // a file's tests is deliberate; inlining would duplicate the
        // contract in every test.
        'vitest/no-hooks': 'off',

        // File-scoped `afterEach` above the describes serves several
        // blocks at once; a wrapper `describe` would add nesting for
        // nothing.
        'vitest/require-top-level-describe': 'off',

        // Misfires on element-presence checks
        // (`expect(getByText(...)).toBeTruthy()`), where `toBe(true)` is
        // wrong; it also contradicts the two offs above.
        'vitest/prefer-strict-boolean-matchers': 'off',

        // `toHaveLength` states what is measured and prints both
        // lengths on failure; the 8 sites converted.
        'vitest/prefer-to-have-length': 'error',

        // All 7 hits are module top-level code in workers, build scripts
        // and app entries — not test setup; the rule reads any top-level
        // statement as a hook candidate.
        'vitest/require-hook': 'off',

        // The sites already emit one `it` per case from a for-of
        // (golden presets, shader compiles); the color loop batches
        // three expects per case on purpose.
        'vitest/prefer-each': 'off',

        // `toBeDefined()` states presence directly instead of asserting
        // a non-match against `undefined`; the sole hit converted.
        'vitest/prefer-to-be': 'error',

        // The sole site asserts an invariant between two derived
        // booleans (arity vs terminal family); there is no operand to
        // match directly.
        'vitest/prefer-equality-matcher': 'off',

        // Single owner of the padding trio: a blank line between test
        // blocks keeps cases delimited; the one missing site
        // (Clock.test.ts) fixed.
        'vitest/padding-around-test-blocks': 'error',

        // Tests rely on the project default timeout; asserting a per-test
        // timeout on ~440 sites duplicates it without catching regressions.
        'vitest/require-test-timeout': 'off',
    },
} satisfies Omit<OxlintOverride, 'files'>;

const reactLint = {
    rules: {
        'react/error-boundaries': 'error',
        'react/exhaustive-deps': 'warn',
        'react/globals': 'error',

        // Redundant with `react/rules-of-hooks` (already error; upstream ships
        // this one disabled for that reason) and it misreads WebGL
        // `gl.useProgram` as a hook.
        'react/hooks': 'off',

        'react/immutability': 'error',
        'react/incompatible-library': 'warn',
        'react/invariant': 'error',
        'react/memo-dependencies': 'error',
        'react/no-deriving-state-in-effects': 'error',
        'react/only-export-components': [
            'warn',
            {
                allowConstantExport: true,
            },
        ],
        'react/preserve-manual-memoization': 'error',
        'react/purity': 'error',
        'react/refs': 'error',
        'react/rule-suppression': 'error',
        'react/rules-of-hooks': 'error',
        'react/self-closing-comp': 'error',
        'react/set-state-in-effect': 'error',
        'react/set-state-in-render': 'error',
        'react/static-components': 'error',
        'react/syntax': 'error',
        'react/todo': 'error',
        'react/unsupported-syntax': 'error',
        'react/use-memo': 'error',
        'react/void-use-memo': 'error',

        // jslint
        'react/react-in-jsx-scope': 'off',

        // ─────────────────────────────────────────────
        // Performance — React Compiler redundancy
        // ─────────────────────────────────────────────

        // React Compiler is enabled (`compiler: true`) and conventions forbid
        // hand-written memoization; the compiler stabilizes props, so this rule
        // duplicates what it already does.
        'react-perf/jsx-no-new-function-as-prop': 'off',

        // React Compiler is enabled (`compiler: true`) and conventions forbid
        // hand-written memoization; the compiler stabilizes props, so this rule
        // duplicates what it already does.
        'react-perf/jsx-no-new-object-as-prop': 'off',

        // React Compiler is enabled (`compiler: true`) and conventions forbid
        // hand-written memoization; the compiler stabilizes props, so this rule
        // duplicates what it already does.
        'react-perf/jsx-no-jsx-as-prop': 'off',

        // React Compiler is enabled (`compiler: true`) and conventions forbid
        // hand-written memoization; the compiler stabilizes props, so this rule
        // duplicates what it already does.
        'react-perf/jsx-no-new-array-as-prop': 'off',

        // Index keys are used on static visualization lists (SVG elements,
        // color swatches, scatter dots) whose order never changes; an index
        // key is stable and correct here.
        'react/no-array-index-key': 'off',

        // A `new Vector3()`/`new Quaternion()` default prop is a fresh object
        // per call; hoisting it to a module constant would share one mutable
        // instance across every component — worse than the warning targets.
        'react/no-object-type-as-default-prop': 'off',

        // Context values are already stable (`useState` + a module-level
        // object); React Compiler memoizes the value prop, so this rule is
        // redundant.
        'react/jsx-no-constructed-context-values': 'off',

        // A fragment wrapping a single element adds a nesting level that
        // says nothing; return the element directly.
        'react/jsx-no-useless-fragment': 'error',

        // A `checked` input without `onChange`/`readOnly` warns and freezes,
        // and passing both `checked` and `defaultChecked` makes React pick
        // one silently. Controlled wrappers spread exactly one of them.
        'react/checked-requires-onchange-or-readonly': 'error',

        // All 214 hits are apostrophes/quotes in French prose (notebook
        // notes); none is `>`/`}`. This oxlint build accepts no `forbid`
        // option to narrow the rule, and escaping every apostrophe to
        // `&apos;` would harm the prose it claims to protect.
        'react/no-unescaped-entities': 'off',

        // Style — React/JSX rules (#45)

        // Spreading is the forwarding contract of the UI primitives:
        // `Button`/`Stack`/`Slider` pass `{...props}` and
        // `{...stylex.props(...)}` to their DOM node, and wrappers
        // throughout forward their props the same way. The 343 hits
        // are those intentional composition points (plus the pixel
        // docs views); enumerating every prop would break polymorphic
        // forwarding and the StyleX `style` prop for no correctness
        // gain — TypeScript already checks the spread shapes.
        'react/jsx-props-no-spreading': 'off',

        // JSX depth is structure, not control-flow complexity: the
        // default cap of 2 bans ordinary composition, and the 277
        // hits (depth 3-6) are declarative layout/document trees
        // (ControlPanel > ControlSection > controls, pixel docs
        // views, notebook notes) whose nesting mirrors the rendered
        // structure. No threshold separates readable trees from
        // tangled ones; component extraction is already governed by
        // the one-level-of-abstraction convention (cf. the
        // `max-lines`/`max-statements` offs above).
        'react/jsx-max-depth': 'off',

        // A bare boolean attribute already means `true` in JSX
        // (`enablePan`, `showCanvas`); writing `={true}` restates it.
        // All 28 hits were that literal and now omit the value.
        'react/jsx-boolean-value': 'error',

        // All 23 hits are value-only `const [liveObject] = useState(...)`:
        // lazy singletons (Clock, Uniforms, View, EngineStore, pools)
        // created once and mutated in place, per the live-objects
        // convention. The setter is intentionally unused — naming a
        // pair would bind a dead `setX` at every site.
        'react/hook-use-state': 'off',

        // The sole production class component is `ErrorBoundary`,
        // which now initializes state in its constructor (the
        // canonical error-boundary shape). The two test doubles keep
        // a field initializer — see the test override below.
        'react/state-in-constructor': 'error',

        // Handler values carry the `handle` prefix and handler props
        // the `on` prefix (conventions): `useSliderState` returned its
        // callback as `onChange`, which failed as a value for
        // `onValueChange` at both sliders. It is now `handleValueChange`.
        'react/jsx-handler-names': 'error',

        // The sole hit is `ErrorBoundary.handleRetry`, and an error
        // boundary must be a class component (`getDerivedStateFromError`
        // has no hook form): `setState` is the only way to clear the
        // captured error and remount the children. Banning it would
        // ban the boundary itself.
        'react/no-set-state': 'off',

        // Restriction — React/JSX rules (#48)

        // JSX text children are ordinary UI copy (button labels, overlay
        // messages) and the notebook's prose notes; forcing them into
        // constants or expression children adds indirection the
        // conventions' "comments only for why" spirit does not extend to
        // strings. No string-catalog convention exists to enforce.
        'react/jsx-no-literals': 'off',

        // JSX only lives in .tsx files per repo convention (PascalCase
        // component files); this rule forbids JSX anywhere else.
        // useLevaControls.tsx had no JSX, so it was renamed to .ts.
        'react/jsx-filename-extension': ['error', { extensions: ['.tsx'] }],

        // three.js/R3F props on custom JSX elements (receiveShadow, args,
        // castShadow, …) are not typos on HTML attributes; @react-three/fiber
        // types them, so this rule has nothing to verify here.
        'react/no-unknown-property': 'off',

        // `style`/`className` forwarding is the composition contract of the
        // UI primitives (`Button`, `Stack`, `Slider` spread props onto their
        // DOM node; StyleX `stylex.props(...)` too). TypeScript already
        // checks the spread shapes, so forbidding these props breaks the
        // forwarding pattern for no gain.
        'react/forbid-component-props': 'off',

        // Bans more than one component per file; the repo already keeps
        // related components together (doc views, test doubles, scenario
        // helpers), and conventions do not prescribe one component per
        // file — splitting them would scatter single-owner units.
        'react/no-multi-comp': 'off',

        // The only hit is `Button`, which already declares `type` (default
        // `'button'`) as a component prop; the rule only sees literals, so
        // forcing `type="button"` in the JSX would break the `type` API.
        'react/button-has-type': 'off',
    },
} satisfies Omit<OxlintOverride, 'files'>;

const nodeLint = {
    env: {
        node: true,
    },
    rules: {
        'no-console': 'off',
        // Node tooling legitimately imports Node builtins.
        'import/no-nodejs-modules': 'off',
    },
} satisfies Omit<OxlintOverride, 'files'>;

const workerLint = {
    env: {
        worker: true,
        browser: false,
    },
    rules: {
        // Les Web Workers utilisent DedicatedWorkerGlobalScope.postMessage(msg, transfer), pas window.postMessage
        'unicorn/require-post-message-target-origin': 'off',
    },
} satisfies Omit<OxlintOverride, 'files'>;

export default defineConfig({
    defaultPackage: './apps/playground',
    create: {
        templates: [
            {
                name: 'new-mini-app',
                description: 'Scaffold a new mini-app from the specimen template.',
                template: './tools/new-mini-app',
            },
        ],
    },
    staged: {
        '*': 'vp check --fix',
    },
    test: {
        projects: ['packages/*', 'apps/*', 'tools/*'],
        exclude: [...configDefaults.exclude],
        isolate: false,
        fsModuleCache: true,
    },
    fmt: {
        ignorePatterns: ['dist/**', '.agents/skills'],
        tabWidth: 4,
        singleQuote: true,
        sortImports: true,
        jsdoc: true,
    },
    lint: {
        jsPlugins: [
            { name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' },
            './tools/lint/types-plugin.js',
        ],
        options: { typeAware: true, typeCheck: true },
        plugins: [
            'import',
            'typescript',
            'unicorn',
            'oxc',
            'react',
            'react-perf',
            'vitest',
            'jsx-a11y',
            'promise',
            'jsdoc',
            'eslint',
            'node',
        ],
        categories: {
            correctness: 'error',
            suspicious: 'error',
            pedantic: 'error',
            perf: 'error',
            style: 'error',
            restriction: 'error',
            nursery: 'error',
        },
        rules: baseLint.rules,
        overrides: [
            {
                files: ['packages/**', 'apps/**'],
                excludeFiles: ['**.worker.ts', 'tools/worker-pool/src/*.ts'],
                ...reactLint,
            },
            {
                files: ['tools/**'],
                ...nodeLint,
            },
            {
                files: ['**/*.worker.ts', 'tools/worker-pool/src/*.ts'],
                ...workerLint,
            },
            {
                // Config files run in Node and require default exports.
                // lint.overrides : un plugin exige un export par défaut
                files: [
                    '**/vite.config.ts',
                    '**/playwright.config.ts',
                    './tools/new-mini-app/src/*',
                    'tools/lint/*.js',
                ],
                ...nodeLint,
                rules: {
                    ...nodeLint.rules,
                    'import/no-default-export': 'off',
                },
            },
            {
                // Tests need assertion, and identity-only doubles (`{} as Engine`)
                // are the honest way to test a store that only compares references.
                // A bare `new` in tests often constructs solely for its side effects
                // (shader compilation, rollback-on-throw) and the instance is unused.
                files: ['**/*.test.ts', '**/*.test.tsx'],
                rules: {
                    // Tests spawn processes and read fixtures via Node builtins.
                    'import/no-nodejs-modules': 'off',
                    // The glaze error-boundary doubles are minimal copies of
                    // the production boundary; a field initializer states
                    // their initial message in one line. Constructor
                    // boilerplate would obscure the double, not the state.
                    'react/state-in-constructor': 'off',
                    'eslint/no-new': 'off',
                    // Vitest asymmetric matchers are typed `any`; assigned only
                    // inside expected objects, never propagated as app values.
                    'typescript/no-unsafe-assignment': 'off',
                    'typescript/no-unsafe-type-assertion': 'off',
                    'typescript/no-unsafe-class-instance-assignment': 'off',
                    'node/no-process-env': 'off',
                },
            },
            {
                //  A .cjs config must use require.
                files: ['**/*.cjs'],
                rules: {
                    // JSON.parse returns `any`; this config only reads package exports.
                    'typescript/no-unsafe-assignment': 'off',
                    'typescript/no-require-imports': 'off',
                    // A `.cjs` config runs in Node and reads package files.
                    'import/no-nodejs-modules': 'off',
                },
            },
            {
                // Playwright serializes evaluate() arguments, so inner params
                // must reuse the outer names.
                files: ['**/e2e/**', '**/*.e2e.ts'],
                rules: {
                    // E2e harnesses run in Node (fs/path fixtures, servers).
                    'import/no-nodejs-modules': 'off',
                    'eslint/no-shadow': 'off',
                    // Playwright evaluate results from dynamically imported
                    // modules are `any`; test-only values are checked after.
                    'typescript/no-unsafe-assignment': 'off',
                },
            },
            {
                // The StyleX Vite factory is typed as returning `any`; Vite
                // validates the resulting plugin shape when loading the config.
                files: ['tools/config/defineAppConfig.ts'],
                rules: {
                    'typescript/no-unsafe-return': 'off',
                },
            },
            {
                // `buildFont.ts` is a Node build script run via tsx: it has
                // its own `tsconfig.node.json` include and is excluded from
                // the app tsconfig, so `node:fs` writes are its purpose.
                files: ['packages/ui/src/visuals/glyph/buildFont.ts'],
                rules: {
                    'import/no-nodejs-modules': 'off',
                },
            },
        ],
    },
    run: {
        cache: true,
        tasks: {
            deps: {
                command:
                    'mkdir -p .reports && depcruise packages apps tools --output-type dot | dot -T svg > .reports/dependency-graph.svg',
                cache: false,
            },
            'lint:boundaries': {
                command: 'depcruise packages apps tools',
                cache: false,
            },
            'lint:types': { command: 'node tools/lint/check-types-location.mjs', cache: false },
            knip: {
                command:
                    'mkdir -p .reports && knip --reporter json > ./.reports/knip.json; knip --reporter markdown > ./.reports/knip.md',
                cache: false,
            },
        },
    },
});
