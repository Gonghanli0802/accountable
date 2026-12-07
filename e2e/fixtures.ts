import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { test as base, expect, type Locator, type Page } from '@playwright/test'

export type { Page }

export const API_PORT = 8001
export const DB_PATH = path.resolve(__dirname, '.data/e2e.db')
const REPO = path.resolve(__dirname, '..')

/** Run one of the backend's commands (seed or clear) against the test database. */
function cli(command: 'seed' | 'clear') {
  execFileSync('uv', ['run', 'python', '-m', 'accountable.cli', command], {
    cwd: REPO,
    env: { ...process.env, ACCOUNTABLE_DB_PATH: DB_PATH },
    stdio: 'pipe',
  })
}
export const seed = () => cli('seed')
export const clear = () => cli('clear')

/** Read the test backend directly, so a test can compare the screen with the data. */
export const api = {
  async get<T = unknown>(pathname: string): Promise<T> {
    const response = await fetch(`http://127.0.0.1:${API_PORT}/api${pathname}`)
    if (!response.ok) throw new Error(`GET ${pathname} gave ${response.status}`)
    return (await response.json()) as T
  },
  async post<T = unknown>(pathname: string, body: unknown): Promise<T> {
    const response = await fetch(`http://127.0.0.1:${API_PORT}/api${pathname}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok)
      throw new Error(`POST ${pathname} gave ${response.status}: ${await response.text()}`)
    return (await response.json()) as T
  },
}

/**
 * Drag a card the way a person does: press, move in small steps (dnd-kit waits for a few
 * pixels of movement before a drag starts), and release over the target.
 */
export async function dragCard(
  page: Page,
  card: Locator,
  target: Locator,
  where: 'top' | 'center' | 'bottom' = 'center',
) {
  const from = await card.boundingBox()
  const to = await target.boundingBox()
  if (!from || !to) throw new Error('Card or target is not visible')
  const startX = from.x + from.width / 2
  const startY = from.y + from.height / 2
  const endX = to.x + to.width / 2
  const endY =
    where === 'top' ? to.y + 4 : where === 'bottom' ? to.y + to.height - 4 : to.y + to.height / 2
  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX + 6, startY + 6, { steps: 3 })
  await page.mouse.move(endX, endY, { steps: 20 })
  await page.mouse.move(endX, endY + 1, { steps: 2 })
  await page.mouse.up()
}

type Fixtures = {
  /** Patterns of console errors or failed requests the test expects, such as a refused move. */
  allowProblems: (pattern: RegExp) => void
}

/** A page that fails the test on any console error or warning, page error, or failed /api request. */
export const test = base.extend<Fixtures & { problems: { allowed: RegExp[]; seen: string[] } }>({
  // Playwright requires the empty braces: this fixture uses no other fixture.
  // eslint-disable-next-line no-empty-pattern
  problems: async ({}, use) => {
    await use({ allowed: [], seen: [] })
  },
  allowProblems: async ({ problems }, use) => {
    await use((pattern) => problems.allowed.push(pattern))
  },
  page: async ({ page, problems }, use) => {
    const note = (message: string) => problems.seen.push(message)
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') {
        note(`console ${message.type()}: ${message.text()}`)
      }
    })
    page.on('pageerror', (error) => note(`page error: ${error.message}`))
    page.on('requestfailed', (request) => {
      const reason = request.failure()?.errorText ?? ''
      // A reload or a page change cancels requests still in flight: that's the browser, not a failure.
      if (request.url().includes('/api/') && !reason.includes('ERR_ABORTED')) {
        note(`request failed: ${request.method()} ${request.url()} ${reason}`)
      }
    })
    page.on('response', (response) => {
      if (response.url().includes('/api/') && response.status() >= 400) {
        note(`api ${response.status()}: ${response.request().method()} ${response.url()}`)
      }
    })
    await use(page)
    const unexpected = problems.seen.filter(
      (message) => !problems.allowed.some((pattern) => pattern.test(message)),
    )
    expect(unexpected, 'console errors, warnings or failed /api requests').toEqual([])
  },
})

export { expect }

/** A short unique suffix, so records a test adds never clash with earlier runs or the sample data. */
export function uid(): string {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`
}

export type Mode = 'light' | 'dark'
export const MODES: Mode[] = ['light', 'dark']

/** Open every page in this mode, as if it had been chosen earlier in this browser. */
export async function startIn(page: Page, mode: Mode) {
  await page.addInitScript((theme) => localStorage.setItem('accountable-theme', theme), mode)
}

/** Pick an option in one of the app's selects (Radix), found by its label. */
export async function choose(page: Page, label: string | RegExp, option: string) {
  await page
    .getByRole('dialog')
    .getByLabel(label, { exact: typeof label === 'string' })
    .click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

/** Today's date from local parts, as the app works it out. */
export function todayISO(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** The text of every body row's first cell, in order. */
export async function firstColumn(page: Page): Promise<string[]> {
  return page.locator('tbody tr td:first-child').allInnerTexts()
}

/** "$48,000 USD", as the app writes money. */
export function usd(value: number): string {
  return `$${Math.round(value).toLocaleString('en-US')} USD`
}
