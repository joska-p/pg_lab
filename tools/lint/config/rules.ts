// All categories except `nursery` are 'error' (see vite.config.ts).
// Only list here: rules with options, JS-plugin rules, and opt-outs (with the why).
import type { OxlintOverride } from 'vite-plus/lint';

const blockStatements = ['block', 'if', 'for', 'while', 'do', 'switch', 'try', 'function', 'class'];

export const configuredRules = {
    'local/no-type-barrel': 'error',
    'vite-plus/prefer-vite-plus-imports': 'error',

    // ── Sauts de ligne automatiques (auto-fixables via vp check --fix) ──
    '@stylistic/padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: '*', next: 'return' },
        { blankLine: 'always', prev: ['const', 'let'], next: '*' },
        { blankLine: 'any', prev: ['const', 'let'], next: ['const', 'let'] },
        // Remplace 'block-like' sans déclencher le crash AST d'Oxlint :
        { blankLine: 'always', prev: blockStatements, next: '*' },
        { blankLine: 'always', prev: '*', next: blockStatements },
        { blankLine: 'always', prev: '*', next: 'export' },
        { blankLine: 'always', prev: 'export', next: '*' },
        { blankLine: 'any', prev: 'export', next: 'export' },
    ],
    // Ligne vide entre les méthodes de classe (sauf sur une seule ligne)
    '@stylistic/lines-between-class-members': ['error', 'always', { exceptAfterSingleLine: true }],

    'no-use-before-define': ['error', { functions: true, classes: true, variables: true }],
    'eslint/one-var': ['error', 'never'],
    'import/no-unassigned-import': [
        'error',
        { allow: ['**/*.css', '@testing-library/jest-dom/*'] },
    ],
    'import/consistent-type-specifier-style': ['error', 'prefer-top-level'],
    'typescript/consistent-type-assertions': ['error', { assertionStyle: 'as' }],
    'typescript/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
    ],
    'typescript/consistent-indexed-object-style': ['error', 'record'],
    'typescript/method-signature-style': ['error', 'property'],
    'typescript/array-type': ['error', { default: 'array' }],
    // kebab-case is tolerated until the existing files are renamed.
    'unicorn/filename-case': [
        'error',
        { cases: { camelCase: true, pascalCase: true, kebabCase: true } },
    ],
} satisfies OxlintOverride['rules'];

export const disabledRules = {
    // ── Size and complexity: conventions bound abstraction, not counts ──
    'eslint/max-lines': 'off',
    'eslint/max-lines-per-function': 'off',
    'eslint/max-statements': 'off',
    'eslint/max-params': 'off', // WebGL/DOM mirrored signatures, pixel kernels
    'eslint/max-classes-per-file': 'off',
    'eslint/complexity': 'off',
    'import/max-dependencies': 'off', // registries; cycles are checked elsewhere
    'unicorn/max-nested-calls': 'off', // declarative data building

    // ── Language features used on purpose ──
    'oxc/no-optional-chaining': 'off',
    'oxc/no-rest-spread-properties': 'off',
    'oxc/no-async-await': 'off',
    'oxc/no-map-spread': 'off', // immutable nested updates
    'eslint/no-await-in-loop': 'off', // sequential I/O
    'eslint/no-bitwise': 'off', // RNG, color codecs
    'eslint/no-plusplus': 'off',
    'eslint/no-continue': 'off', // guard clauses keep loops flat
    'eslint/no-ternary': 'off',
    'eslint/no-void': 'off', // fire-and-forget; see the README
    'eslint/no-undefined': 'off',
    'eslint/no-param-reassign': 'off', // RNG seed state
    'eslint/no-empty-function': 'off', // no-op callbacks, mocks
    'eslint/no-console': 'off', // diagnostics at boundaries
    'unicorn/no-null': 'off', // DOM, WebGL and React contracts

    // ── TypeScript explicitness: would add churn, not safety ──
    'typescript/explicit-module-boundary-types': 'off',
    'typescript/explicit-function-return-type': 'off',
    'typescript/explicit-member-accessibility': 'off',
    'typescript/prefer-readonly-parameter-types': 'off',
    'typescript/strict-boolean-expressions': 'off',
    'typescript/strict-void-return': 'off',
    'typescript/no-confusing-void-expression': 'off',
    'typescript/consistent-return': 'off', // covered by `noImplicitReturns`
    'typescript/no-var-requires': 'off', // covered by `no-require-imports`
    'typescript/no-unnecessary-condition': 'off', // runtime WebGL null guards
    'typescript/prefer-optional-chain': 'off', // changes async polling semantics

    // ── Promises and callbacks ──
    'typescript/promise-function-async': 'off',
    'promise/prefer-await-to-then': 'off', // lazy import chains
    'promise/prefer-await-to-callbacks': 'off', // native callback APIs
    'promise/avoid-new': 'off', // bridging callback APIs
    // Rejections are covered by `typescript/no-floating-promises`, which `void` bypasses.
    'promise/catch-or-return': 'off',
    'node/no-sync': 'off',
    'node/callback-return': 'off',

    // ── Duplicates or conflicts with another owner ──
    'eslint/no-duplicate-imports': 'off', // import/no-duplicates
    'unicorn/no-negated-condition': 'off', // eslint/no-negated-condition
    'eslint/no-eq-null': 'off', // eslint/eqeqeq
    'eslint/default-case': 'off', // switch-exhaustiveness-check
    'eslint/no-useless-return': 'off', // conflicts with promise/always-return
    'eslint/sort-imports': 'off', // formatter
    'unicorn/number-literal-case': 'off', // formatter

    // ── Modules: named exports, colocated ──
    'import/no-named-export': 'off',
    'import/prefer-default-export': 'off',
    'import/group-exports': 'off',
    'import/exports-last': 'off',
    'import/no-namespace': 'off', // stylex, three, fast-check
    'import/no-commonjs': 'off', // .cjs tooling configs
    'import/unambiguous': 'off', // .cjs tooling configs
    'import/no-relative-parent-imports': 'off', // until path aliases exist
    'unicorn/import-style': 'off',
    'unicorn/prefer-export-from': 'off', // type re-exports also used locally

    // ── Style ──
    'eslint/capitalized-comments': 'off', // French comments, unit labels
    'eslint/no-inline-comments': 'off',
    'eslint/sort-keys': 'off', // key order is meaningful
    'eslint/id-length': 'off', // x/y/z, r/g/b
    'eslint/no-magic-numbers': 'off', // datasets and fixtures
    'eslint/func-style': 'off',
    'eslint/prefer-destructuring': 'off',
    'eslint/init-declarations': 'off',
    'eslint/class-methods-use-this': 'off',

    // ── Unicorn suggestions that would change behavior or lose intent ──
    'unicorn/prefer-type-error': 'off',
    'unicorn/prefer-number-coercion': 'off', // `px` suffix, NaN guards
    'unicorn/prefer-code-point': 'off', // would change hash output
    'unicorn/prefer-query-selector': 'off', // dynamic ids
    'unicorn/prefer-modern-math-apis': 'off',
    'unicorn/no-array-for-each': 'off',
    'unicorn/prefer-number-properties': 'off',
    'unicorn/no-array-reduce': 'off',
    'unicorn/numeric-separators-style': 'off', // ids, not quantities
    'unicorn/prefer-global-this': 'off', // names the target environment
    'unicorn/relative-url-style': 'off', // Vite worker URLs need './'
    'unicorn/prefer-structured-clone': 'off', // tests the JSON boundary
    'unicorn/custom-error-definition': 'off', // GlazeFault vocabulary

    // ── JSDoc: TypeScript already states the types ──
    'jsdoc/require-param': 'off',
    'jsdoc/require-returns': 'off',
} satisfies OxlintOverride['rules'];
