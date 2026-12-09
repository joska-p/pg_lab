import { defineConfig } from 'vite-plus';
import { configDefaults } from 'vite-plus/test/config';

import { baseLint } from './tools/lint/base.ts';
import { nodeLint } from './tools/lint/node.ts';
import { reactLint } from './tools/lint/react.ts';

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
        jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
        options: { typeAware: true, typeCheck: true },
        plugins: baseLint.plugins,
        categories: {
            correctness: 'error',
        },
        rules: baseLint.rules,
        overrides: [
            {
                files: ['packages/**', 'apps/**'],
                ...reactLint,
            },
            {
                files: ['tools/**'],
                ...nodeLint,
            },
            {
                // Config files run in Node and require default exports.
                files: ['**/vite.config.ts', './tools/new-mini-app/src/*'],
                ...nodeLint,
                rules: {
                    ...nodeLint.rules,
                    'import/no-default-export': 'off',
                },
            },
            {
                // Tests need assertion.
                files: ['**/*.test.ts'],
                rules: {
                    'typescript/no-unsafe-type-assertion': 'off',
                },
            },
        ],
    },
    run: {
        cache: true,
        tasks: {
            knip: {
                command:
                    'knip --reporter json > ./reports/knip.json; knip --reporter markdown > ./reports/knip.md',
                cache: false,
            },
        },
    },
});
