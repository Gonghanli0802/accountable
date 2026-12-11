import { execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { test as base, expect, type Locator, type Page } from '@playwright/test'

export type { Page }

export const API_PORT = 8001
export const API_URL = `http://127.0.0.1:${API_PORT}/api`
export const DB_PATH = path.resolve(__dirname, '.data/e2e.db')
/**
 * The browser's storage once Nina Hart has signed in, saved by sign-in.setup.ts. It holds her
 * token, so it's kept outside the repo, where gitleaks (rightly) doesn't look.
 */
export const NINA_STATE = path.join(os.tmpdir(), 'accountable-e2e', 'nina.json')
/** For `test.use({ storageState: signedOut })`: a browser where nobody has signed in. */
export const signedOut = { cookies: [], origins: [] }

/** Local mode's made-up teammates, all with the password `sample-password`. */
export const PASSWORD = 'sample-password'
export const TEAMMATES = {
  nina: { name: 'Nina Hart', email: 'nina@example.com' },
  sam: { name: 'Sam Okoro', email: 'sam@example.com' },
  casey: { name: 'casey', email: 'casey@example.com' },
}
export type Teammate = keyof typeof TEAMMATES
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

/** Sign in through the backend's local route, as the sign-in form does. */
async function tokenFor(teammate: Teammate): Promise<string> {
  const response = await fetch(`${API_URL}/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: TEAMMATES[teammate].email, password: PASSWORD }),
  })
  if (!response.ok) throw new Error(`Signing in as ${teammate} gave ${response.status}`)
  return ((await response.json()) as { token: string }).token
}

/** The test backend, signed in as a teammate, so a test can compare the screen with the data. */
export function apiAs(teammate: Teammate) {
  let token: Promise<string> | null = null
  async function send<T>(method: string, pathname: string, body?: unknown): Promise<T> {
    token ??= tokenFor(teammate)
    const headers: Record<string, string> = { Authorization: `Bearer ${await token}` }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    const response = await fetch(`${API_URL}${pathname}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (!response.ok)
      throw new Error(`${method} ${pathname} gave ${response.status}: ${await response.text()}`)
    return (await response.json()) as T
  }
  return {
    get: <T = unknown>(pathname: string) => send<T>('GET', pathname),
    post: <T = unknown>(pathname: string, body: unknown) => send<T>('POST', pathname, body),
    patch: <T = unknown>(pathname: string, body: unknown) => send<T>('PATCH', pathname, body),
  }
}

/** The test backend as Nina Hart, who the browser is signed in as too. */
export const api = apiAs('nina')

/** Sign in through the form on the sign-in screen. */
export async function signIn(page: Page, teammate: Teammate = 'nina') {
  await page.getByLabel('Email').fill(TEAMMATES[teammate].email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

/** The search box in the page's header row. */
export const searchBox = (page: Page) =>
  page.getByRole('combobox', { name: 'Search organizations, contacts and deals' })

/** The sign-in screen, in place of the page. */
export const signInScreen = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Sign in', exact: true })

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

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])

/** True for a request to another computer. Local mode never contacts Supabase, or anyone else. */
function leavesLocalhost(url: string): boolean {
  const { protocol, hostname } = new URL(url)
  return ['http:', 'https:', 'ws:', 'wss:'].includes(protocol) && !LOCAL_HOSTS.has(hostname)
}

/**
 * A page that fails the test on any console error or warning, page error, failed /api request,
 * or request that leaves localhost.
 */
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
    page.on('request', (request) => {
      if (leavesLocalhost(request.url())) note(`request left localhost: ${request.url()}`)
    })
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
    expect(
      unexpected,
      'console errors, warnings, failed /api requests or requests leaving localhost',
    ).toEqual([])
  },
})

export { expect }

/** A short unique suffix, so records a test adds never clash with earlier runs or the sample data. */
export function uid(): string {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`
}

export type Mode = 'light' | 'dark'
export const MODES: Mode[] = ['light', 'dark']

/** Open every page in this theme, as if it had been picked earlier in this browser. */
export async function startIn(page: Page, theme: Mode | 'system') {
  await page.addInitScript((picked) => localStorage.setItem('accountable-theme', picked), theme)
}

/** Your initials at the end of the header row, which open the menu. */
export const initialsButton = (page: Page, name = 'Nina Hart') =>
  page.getByRole('button', { name: `Menu for ${name}` })

/** The menu under your initials, once open. */
export const userMenu = (page: Page) => page.getByRole('dialog', { name: 'Your menu' })

/** Pick a theme in the menu, then close it. */
export async function pickTheme(page: Page, theme: 'Light' | 'Dark' | 'System') {
  await initialsButton(page).click()
  await userMenu(page).getByText(theme, { exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(userMenu(page)).toBeHidden()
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
