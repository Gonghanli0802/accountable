// The phone and tablet tests, once, in WebKit: Safari's engine (plan.md, Test). Run it with
//   npx playwright test -c docs/changes/adptive-view/screens/webkit.config.ts
// Swiping and holding are left out: the tests do them through Chrome's own developer controls.
import path from 'node:path'
import { defineConfig } from '@playwright/test'
import everyday from '../../../../playwright.config'

const REPO = path.resolve(__dirname, '../../../..')
const NEEDS_CHROME = /swip|held card|holding a card|from far down/

export default defineConfig({
  ...everyday,
  testDir: path.join(REPO, 'e2e'),
  outputDir: path.join(REPO, 'test-results/webkit'),
  testMatch: /(small-screens|top-bar|layout-change|.*-touch)\.spec\.ts/,
  grepInvert: NEEDS_CHROME,
  use: { ...everyday.use, channel: undefined, browserName: 'webkit' },
  webServer: [everyday.webServer!].flat().map((server) => ({ ...server, cwd: REPO })),
})
