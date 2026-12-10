import os from 'node:os'
import path from 'node:path'
import { defineConfig } from '@playwright/test'

// The end-to-end tests start their own backend and frontend on ports of their own,
// with a database of their own, so they never touch your data.
export const E2E_API_PORT = 8001
export const E2E_WEB_PORT = 5174
export const E2E_DB_PATH = path.resolve(__dirname, 'e2e/.data/e2e.db')
// Nina Hart's signed-in browser storage, saved by the setup project. It holds her token, so
// it's kept outside the repo (as e2e/fixtures.ts says).
const NINA_STATE = path.join(os.tmpdir(), 'accountable-e2e', 'nina.json')

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  // When CI is set, also write an HTML report. The GitHub workflow doesn't run these tests.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL: `http://localhost:${E2E_WEB_PORT}`,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Signs in as Nina Hart through the form. Every other test starts from her storage,
    // apart from the signed-out ones, which empty it.
    { name: 'sign-in', testMatch: /.*\.setup\.ts/ },
    {
      name: 'chrome',
      dependencies: ['sign-in'],
      use: { storageState: NINA_STATE },
    },
  ],
  webServer: [
    {
      command: `uv run uvicorn accountable.main:app --port ${E2E_API_PORT} --log-level warning`,
      // Without a token the API answers 401, which Playwright counts as ready.
      url: `http://127.0.0.1:${E2E_API_PORT}/api/stages`,
      env: { ACCOUNTABLE_DB_PATH: E2E_DB_PATH },
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      // --bypass-lock: Vite allows one dev server per project, and yours may be running.
      command: 'npm --workspace frontend run dev -- --bypass-lock',
      url: `http://localhost:${E2E_WEB_PORT}`,
      env: {
        ACCOUNTABLE_WEB_PORT: String(E2E_WEB_PORT),
        ACCOUNTABLE_API_PORT: String(E2E_API_PORT),
        ACCOUNTABLE_E2E: '1',
      },
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
})
