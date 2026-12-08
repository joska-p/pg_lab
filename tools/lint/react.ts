import type { OxlintOverride } from 'vite-plus/lint';

export const reactLint = {
    plugins: ['import', 'typescript', 'unicorn', 'oxc', 'react'],
    rules: {
        'react/self-closing-comp': 'error',
        'react/rules-of-hooks': 'error',
        'react-hooks/exhaustive-deps': 'error',
        'react-hooks/rules-of-hooks': 'error',
        'react/only-export-components': [
            'warn',
            {
                allowConstantExport: true,
            },
        ],

        'react/syntax': 'error',
        'react/globals': 'error',
        'react/immutability': 'error',
        'react/purity': 'error',
        'react/refs': 'error',

        'react/set-state-in-render': 'error',
        'react/set-state-in-effect': 'error',

        'react/static-components': 'error',
        'react/use-memo': 'error',

        'react/incompatible-library': 'warn',
        'react/preserve-manual-memoization': 'error',
    },
} satisfies Omit<OxlintOverride, 'files'>;
