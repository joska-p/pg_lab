import type { OxlintOverride } from 'vite-plus/lint';

export const vitestRules = {
    'vitest/no-conditional-in-test': 'off', // narrowing guards
    'vitest/padding-around-all': 'off', // only test blocks are padded
    'vitest/padding-around-expect-groups': 'off',
    'vitest/prefer-expect-assertions': 'off',
    'vitest/prefer-strict-equal': 'off',
    'vitest/max-expects': 'off',
    'vitest/no-importing-vitest-globals': 'off', // explicit imports
    'vitest/prefer-to-be-truthy': 'off', // toBe(true) is stricter
    'vitest/prefer-to-be-falsy': 'off',
    'vitest/prefer-strict-boolean-matchers': 'off',
    'vitest/prefer-describe-function-title': 'off',
    'vitest/prefer-lowercase-title': 'off', // PascalCase unit names
    'vitest/prefer-called-times': 'off', // prefer-called-once wins
    'vitest/no-hooks': 'off',
    'vitest/require-top-level-describe': 'off',
    'vitest/require-hook': 'off', // flags worker/build-script top level
    'vitest/prefer-each': 'off',
    'vitest/prefer-equality-matcher': 'off',
    'vitest/require-test-timeout': 'off',
} satisfies OxlintOverride['rules'];
