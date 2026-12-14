import type { OxlintOverride } from 'vite-plus/lint';

// Global on purpose: the react plugins are enabled for the whole repo.
export const reactRules = {
    'react/only-export-components': ['error', { allowConstantExport: true }],
    'react/jsx-filename-extension': ['error', { extensions: ['.tsx'] }],

    'react/hooks': 'off', // duplicates rules-of-hooks, flags `gl.useProgram`
    'react/react-in-jsx-scope': 'off',

    // React Compiler handles memoization.
    'react-perf/jsx-no-new-function-as-prop': 'off',
    'react-perf/jsx-no-new-object-as-prop': 'off',
    'react-perf/jsx-no-jsx-as-prop': 'off',
    'react-perf/jsx-no-new-array-as-prop': 'off',
    'react/jsx-no-constructed-context-values': 'off',

    'react/no-array-index-key': 'off', // static visualization lists
    'react/no-object-type-as-default-prop': 'off', // fresh three.js objects
    'react/no-unescaped-entities': 'off', // French prose
    'react/jsx-props-no-spreading': 'off', // UI primitives forward props
    'react/forbid-component-props': 'off', // style/className forwarding
    'react/jsx-max-depth': 'off',
    'react/jsx-no-literals': 'off',
    'react/hook-use-state': 'off', // lazy live objects
    'react/no-set-state': 'off', // error boundary
    'react/no-unknown-property': 'off', // react-three-fiber
    'react/no-multi-comp': 'off',
    'react/button-has-type': 'off', // `type` is a Button prop
} satisfies OxlintOverride['rules'];
