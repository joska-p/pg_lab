import type { OxlintOverride } from 'vite-plus/lint';
export const nodeLint = {
    plugins: [
        'import',
        'typescript',
        'unicorn',
        'oxc',
        'node',
        'promise',
        'jsdoc',
        'eslint',
        'vitest',
    ],
    env: {
        node: true,
    },
    rules: {
        'no-console': 'off',
    },
} satisfies Omit<OxlintOverride, 'files'>;
