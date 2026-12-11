// Screenshots of the built screens beside mockup 2's, for the person to judge after each phase.
//
//   node docs/changes/multi-user/screens/shoot.mjs http://localhost:5175 http://127.0.0.1:8002 phase-3
//
// The last argument is the folder the screenshots go in, beside this script.
//
// Start the app first, in local mode, with fresh sample data in a database of its own, for example:
//   ACCOUNTABLE_DB_PATH=/tmp/shots.db uv run uvicorn accountable.main:app --port 8002
//   ACCOUNTABLE_WEB_PORT=5175 ACCOUNTABLE_API_PORT=8002 ACCOUNTABLE_E2E=1 \
//     npm --workspace frontend run dev -- --bypass-lock
//
// It adds a deal as Nina Hart, changes it as Sam Okoro, and logs an activity as each, so the
// deal page shows both chips. Never point it at the team's data.
import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const here = path.dirname(fileURLToPath(import.meta.url))
const mockups = path.join(here, '..', 'mockups')
const base = process.argv[2] ?? 'http://localhost:5175'
const apiBase = `${process.argv[3] ?? 'http://127.0.0.1:8002'}/api`
const out = path.join(here, process.argv[4] ?? 'phase-3')
mkdirSync(out, { recursive: true })

async function tokenFor(email) {
  const response = await fetch(`${apiBase}/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'sample-password' }),
  })
  if (!response.ok) throw new Error(`Signing in as ${email} gave ${response.status}`)
  return (await response.json()).token
}

async function send(token, method, pathname, body) {
  const response = await fetch(`${apiBase}${pathname}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`${method} ${pathname} gave ${response.status}`)
  return response.json()
}

const nina = await tokenFor('nina@example.com')
const sam = await tokenFor('sam@example.com')

// A deal like the mockup's: added by Nina, last changed by Sam, an activity from each.
const sample = await send(nina, 'GET', '/deals/6')
const deal = await send(nina, 'POST', '/deals', {
  name: `${sample.name}, second site`,
  organization_id: sample.organization_id,
  contact_id: sample.contact_id,
  stage: 'demo',
  value: sample.value,
  close_date: sample.close_date,
})
await send(sam, 'PATCH', `/deals/${deal.id}`, { value: deal.value + 5000 })
const today = new Date()
const at = (hour) =>
  `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00`
await send(nina, 'POST', '/activities', {
  type: 'call',
  description: 'Walked the program director through the pilot plan',
  deal_id: deal.id,
  occurred_at: at(9),
})
await send(sam, 'POST', '/activities', {
  type: 'note',
  description: 'Asked for the second site’s numbers before pricing',
  deal_id: deal.id,
  occurred_at: at(11),
})

// What to do on a page before its screenshot, after it has loaded.
const STEPS = {
  async search(page) {
    await page.getByRole('combobox', { name: 'Search organizations, contacts and deals' }).fill('car')
    await page.locator('.search-results [role="option"]').first().waitFor()
  },
  async menu(page) {
    await page.getByRole('button', { name: /^Menu for / }).click()
    await page.locator('.user-menu').waitFor()
  },
}

async function shoot(browser, { name, url, theme, signedIn, ready, step }) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    colorScheme: theme,
  })
  await context.addInitScript(
    ([mode, token]) => {
      localStorage.setItem('accountable-theme', mode)
      if (token) localStorage.setItem('accountable-session', token)
    },
    [theme, signedIn ? nina : null],
  )
  const page = await context.newPage()
  await page.goto(base + url)
  await page.locator(ready).first().waitFor()
  await page.waitForLoadState('networkidle')
  if (step) await STEPS[step](page)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
  const file = path.join(out, `${name}.png`)
  await page.screenshot({ path: file })
  await context.close()
  return file
}

const dataUrl = (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`
const BOARD_CSS = `body { margin: 0; padding: 28px; background: #e4ebed; font: 14px system-ui, sans-serif; color: #073b4c; }
  h1 { font-size: 20px; margin: 0 0 16px; } figure { margin: 0; } figcaption { font-weight: 600; margin: 0 0 8px; }
  img { display: block; border-radius: 8px; box-shadow: 0 1px 3px rgba(7,59,76,.2); }
  .grid { display: grid; grid-template-columns: repeat(3, 720px); gap: 24px; }`

async function board(browser, title, tiles, file) {
  const page = await browser.newPage({ viewport: { width: 56 + 3 * 720 + 2 * 24, height: 600 } })
  const figures = tiles
    .map(
      (t) =>
        `<figure><figcaption>${t.label}</figcaption><img src="${dataUrl(t.file)}" style="width:720px"></figure>`,
    )
    .join('')
  await page.setContent(
    `<!doctype html><html><head><style>${BOARD_CSS}</style></head><body><h1>${title}</h1><div class="grid">${figures}</div></body></html>`,
  )
  await page.screenshot({ path: path.join(out, file), fullPage: true })
  await page.close()
}

const browser = await chromium.launch({ channel: 'chrome' })
const signIn = { url: '/', signedIn: false, ready: '.sign-in-panel h1' }
const dashboard = { url: '/', signedIn: true, ready: '[data-testid="recent-entry"]' }
const dealPage = { url: `/deals/${deal.id}`, signedIn: true, ready: '.event' }
// Each comparison: mockup 2's screenshot, then the build in light and dark mode.
const COMPARISONS = [
  { name: 'sign-in', title: 'Sign-in', mockup: '2-header-row-sign-in.png', screen: signIn },
  { name: 'dashboard', title: 'The dashboard', mockup: '2-header-row-dashboard.png', screen: dashboard },
  {
    name: 'search',
    title: 'Search, after typing "car"',
    mockup: '2-header-row-search.png',
    screen: { ...dashboard, step: 'search' },
  },
  {
    name: 'menu',
    title: 'The menu under your initials',
    mockup: '2-header-row-menu-dark.png',
    screen: { ...dashboard, step: 'menu' },
  },
  {
    name: 'deal',
    title: 'A deal: who added it and changed it, and who added each activity',
    mockup: '2-header-row-record.png',
    screen: dealPage,
  },
]
for (const comparison of COMPARISONS) {
  const tiles = [{ label: 'Mockup 2', file: path.join(mockups, comparison.mockup) }]
  for (const theme of ['light', 'dark']) {
    const file = await shoot(browser, { name: `${comparison.name}-${theme}`, theme, ...comparison.screen })
    tiles.push({ label: `Built, ${theme}`, file })
  }
  await board(browser, `${comparison.title}: mockup 2 beside the build`, tiles, `${comparison.name}-board.png`)
}
await shoot(browser, {
  name: 'sample-deal-light',
  theme: 'light',
  url: '/deals/6',
  signedIn: true,
  ready: '.event',
})
await browser.close()
console.log(`Saved in ${out}`)
