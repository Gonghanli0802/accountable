/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173)
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000)

export default defineConfig({
  plugins: [react()],
  server: {
    port: webPort,
    strictPort: true,
    open: !process.env.ACCOUNTABLE_E2E,
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`,
    },
  },
  // Pre-bundle every dependency at start-up, so the first visit to a page never triggers a
  // re-optimization (which shows as a 504 "Outdated Optimize Dep" in the console).
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'react-router',
      '@tanstack/react-query',
      '@tanstack/react-table',
      'recharts',
      '@dnd-kit/core',
      '@dnd-kit/sortable',
      '@dnd-kit/utilities',
      'react-hook-form',
      'zod',
      '@hookform/resolvers/zod',
      '@radix-ui/react-dialog',
      '@radix-ui/react-select',
      '@radix-ui/react-tooltip',
      '@radix-ui/react-checkbox',
      '@radix-ui/react-popover',
      '@supabase/supabase-js',
      'sonner',
      'lucide-react',
      'date-fns',
    ],
  },
  test: {
    // jsdom, so component tests can render; the logic tests don't mind it.
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    // Cold imports on a busy WSL machine pushed tests that usually take under 1s past 5s.
    testTimeout: 15_000,
    // So their tests can read these as text; other CSS stays out of the tests.
    css: { include: [/(tokens|top-bar|small-screens)\.css/] },
    coverage: {
      provider: 'v8',
      // The end-of-turn hook sets its own, so it can run beside `npm run check`.
      reportsDirectory: process.env.ACCOUNTABLE_COVERAGE_DIR ?? 'coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**'],
      reporter: ['text-summary', 'text'],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
})
