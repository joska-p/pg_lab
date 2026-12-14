import type { OxlintOverride } from 'vite-plus/lint';

const nodeLint = {
    env: { node: true },
    rules: { 'import/no-nodejs-modules': 'off' },
} satisfies Omit<OxlintOverride, 'files'>;

export const overrides: OxlintOverride[] = [
    { files: ['tools/**'], ...nodeLint },
    {
        files: ['**/*.worker.ts', 'tools/worker-pool/src/*.ts'],
        env: { worker: true, browser: false },
        rules: {
            // Les Web Workers utilisent DedicatedWorkerGlobalScope.postMessage(msg, transfer), pas window.postMessage
            'unicorn/require-post-message-target-origin': 'off',
        },
    },
    {
        // Config files run in Node and require default exports.
        // lint.overrides : un plugin exige un export par défaut
        files: [
            '**/vite.config.ts',
            '**/playwright.config.ts',
            'tools/new-mini-app/src/*',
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
];
