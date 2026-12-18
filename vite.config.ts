import { defineConfig } from 'vite-plus';

import { nurseryRules } from './tools/lint/config/nursery.ts';
import { overrides } from './tools/lint/config/overrides.ts';
import { reactRules } from './tools/lint/config/react.ts';
import { configuredRules, disabledRules } from './tools/lint/config/rules.ts';
import { vitestRules } from './tools/lint/config/vitest.ts';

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
            { name: '@stylistic', specifier: '@stylistic/eslint-plugin' },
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
        },
        rules: {
            ...configuredRules,
            ...nurseryRules,
            ...disabledRules,
            ...reactRules,
            ...vitestRules,
        },
        overrides,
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
                // Writes both reports, then exits with the JSON run's status.
                command:
                    "sh -c 'mkdir -p .reports; knip --reporter json > .reports/knip.json; s=$?; knip --reporter markdown > .reports/knip.md; exit $s'",
                cache: false,
            },
        },
    },
});
