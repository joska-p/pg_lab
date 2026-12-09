import type { OxlintOverride } from 'vite-plus/lint';

export const reactLint = {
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
    ],

    rules: {
        'react/error-boundaries': 'error',
        'react/exhaustive-deps': 'warn',
        'react/globals': 'error',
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
    },
} satisfies Omit<OxlintOverride, 'files'>;
