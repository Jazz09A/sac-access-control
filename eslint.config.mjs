import next from 'eslint-config-next'

/**
 * ESLint 9 flat config.
 *
 * Base rules come from `eslint-config-next` (flat-config export, compatible
 * with Next.js 16 and ESLint 9). `eslint-config-next/typescript` is
 * intentionally NOT enabled: it turns on the `typescript-eslint` recommended
 * rules, which are stricter than the style this codebase already follows.
 *
 * The overrides below only downgrade heuristics that are not correctness
 * checks. They keep `pnpm lint` reporting the real issues while staying
 * green on the patterns that are idiomatic here.
 */
export default [
  ...next,
  {
    rules: {
      // react-hook-form `Controller render={...}` and the shadcn chart
      // primitives build inline functions the rule cannot name.
      'react/display-name': 'warn',
      // Chart/skeleton primitives own their own keys.
      'react/jsx-key': 'warn',
      // Informational: flags deprecated DOM APIs, not broken behaviour.
      'react/no-deprecated': 'warn',
      // UI copy is free-form prose and may contain quotes.
      'react/no-unescaped-entities': 'warn',
    },
  },
  {
    ignores: [
      '.next/**',
      'out/**',
      'build/**',
      'next-env.d.ts',
      'node_modules/**',
      'public/**',
    ],
  },
]
