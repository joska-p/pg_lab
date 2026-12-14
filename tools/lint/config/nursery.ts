import type { OxlintOverride } from 'vite-plus/lint';

// Pinned one by one so an upgrade cannot silently add unstable rules.
export const nurseryRules = {
    'no-restricted-exports': 'error',
    'no-unreachable-loop': 'error',
    'no-useless-assignment': 'error',
    'import/export': 'error',
    'import/named': 'error',
    'promise/no-return-in-finally': 'error',
    'react/require-render-return': 'error',
    'unicorn/no-useless-iterator-to-array': 'error',
} satisfies OxlintOverride['rules'];
