// ESLint for the TypeScript side: the frontend, the end-to-end tests and their config.
import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/',
      '**/dist/',
      '**/coverage/',
      'test-results/',
      'playwright-report/',
    ],
  },
  {
    files: ['frontend/**/*.{ts,tsx}', 'e2e/**/*.ts', 'playwright.config.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      complexity: ['error', 15],
    },
  },
  // The React rules, for the React app. The end-to-end tests aren't React: Playwright's `use` isn't a hook.
  {
    files: ['frontend/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
  },
  // Last, so Prettier alone decides formatting.
  prettier,
)
