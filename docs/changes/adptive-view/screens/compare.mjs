// Checks that the computer layout hasn't changed: opens the code from before this change and the
// branch side by side, takes the same screenshots of both at 1280px and 1440px, and compares every
// pixel. Each side gets a copy of the same made-up data, so it never touches yours.
//
//   node docs/changes/adptive-view/screens/compare.mjs              the branch against the code before it
//   node docs/changes/adptive-view/screens/compare.mjs --self-test  checks this script: two copies of the
//                                                                   old code match, and a 1px change shows
//   ... --only pipeline                                             only the screens with this in their name
//
// It exits with 1 if anything differs, and saves both screenshots and a picture of the differences.
import { execFileSync, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const BEFORE_COMMIT = 'e55f41e'
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const WORK = path.join(tmpdir(), 'accountable-compare')
const OUT = path.join(WORK, 'differences')
const SELF_TEST = process.argv.includes('--self-test')
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : ''

const SIDES = {
  before: { api: 8021, web: 5191 },
  after: { api: 8022, web: 5192 },
}
const WIDTHS = [1280, 1440]
const MODES = ['light', 'dark']
const WORKERS = 4

// ---------- the two copies ----------

const run = (command, args, env = {}, cwd = REPO) =>
  execFileSync(command, args, { cwd, env: { ...process.env, ...env }, stdio: 'pipe' })

/** The old code, in a folder of its own, using this repo's installed packages. */
function unpackBefore() {
  const folder = path.join(WORK, 'before')
  mkdirSync(folder, { recursive: true })
  const tar = execFileSync('git', ['archive', BEFORE_COMMIT, 'frontend', 'shared'], {
    cwd: REPO,
    maxBuffer: 256 * 1024 * 1024,
  })
  execFileSync('tar', ['-x', '-C', folder], { input: tar })
  symlinkSync(path.join(REPO, 'node_modules'), path.join(folder, 'node_modules'))
  symlinkSync(
    path.join(REPO, 'frontend/node_modules'),
    path.join(folder, 'frontend/node_modules'),
  )
  return path.join(folder, 'frontend')
}

const vite = path.join(REPO, 'node_modules/.bin/vite')

function build(side, frontend) {
  const dist = path.join(WORK, `dist-${side}`)
  run(vite, ['build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'error'], {}, frontend)
  return dist
}

const running = []

/** Start a server in a process group of its own, so stopping it stops what it started too. */
function start(command, args, env, cwd = REPO) {
  const server = spawn(command, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'ignore', 'inherit'],
    detached: true,
  })
  running.push(server)
  return server
}

function stop(server) {
  try {
    process.kill(-server.pid)
  } catch {
    // Already stopped.
  }
}

async function answers(url) {
  for (let tries = 0; tries < 120; tries += 1) {
    try {
      await fetch(url)
      return
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }
  throw new Error(`Nothing answered at ${url}`)
}

const dbPath = (name) => path.join(WORK, `db-${name}`, 'accountable.db')
const startApi = (name, port) =>
  start(
    'uv',
    ['run', 'uvicorn', 'accountable.main:app', '--port', String(port), '--log-level', 'warning'],
    { ACCOUNTABLE_DB_PATH: dbPath(name) },
  )
const apiUrl = (port, pathname) => `http://127.0.0.1:${port}/api${pathname}`

async function as(port, email) {
  const send = async (method, pathname, body, token) => {
    const reply = await fetch(apiUrl(port, pathname), {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
    })
    if (!reply.ok) throw new Error(`${method} ${pathname}: ${await reply.text()}`)
    return reply.json()
  }
  const { token } = await send('POST', '/auth/sign-in', { email, password: 'sample-password' })
  return (method, pathname, body) => send(method, pathname, body, token)
}

/** One sample database, with a deal that two people have worked on, for each side to copy. */
async function makeData() {
  mkdirSync(path.dirname(dbPath('sample')), { recursive: true })
  run('uv', ['run', 'python', '-m', 'accountable.cli', 'seed'], {
    ACCOUNTABLE_DB_PATH: dbPath('sample'),
  })
  const server = startApi('sample', SIDES.before.api)
  await answers(apiUrl(SIDES.before.api, '/stages'))
  const nina = await as(SIDES.before.api, 'nina@example.com')
  const sam = await as(SIDES.before.api, 'sam@example.com')
  const contact = (await nina('GET', '/contacts')).find((c) => c.organization_id)
  const deal = await nina('POST', '/deals', {
    name: 'Regional telehealth and in-person exercise program',
    value: 1250000,
    close_date: '2027-04-30',
    probability: 20,
    stage: 'demo',
    organization_id: contact.organization_id,
    contact_id: contact.id,
  })
  await sam('PATCH', `/deals/${deal.id}`, { probability: 25 })
  stop(server)
  await new Promise((resolve) => server.once('exit', resolve))
  for (const side of Object.keys(SIDES))
    cpSync(path.dirname(dbPath('sample')), path.dirname(dbPath(side)), { recursive: true })
}

// ---------- the screens ----------

const dialog = (page) => page.getByRole('dialog')
const button = (page, name) => page.getByRole('button', { name, exact: true }).first()
const openFirst = async (page) => {
  await page.locator('tbody .name-link').first().click()
  await page.locator('.record-grid').waitFor()
}

/** Each screen: its name, its address, and what to do there before the screenshot. */
const EVERY_SCREEN = [
  ['dashboard', '/'],
  ['organizations', '/organizations'],
  ['contacts', '/contacts'],
  ['deals', '/deals'],
  ['pipeline', '/pipeline'],
  ['pipeline, scrolled to its end', '/pipeline', scrollBoard],
  ['not found', '/nowhere'],
  ['record not found', '/deals/abc'],
  ['the menu', '/', (page) => button(page, 'Menu for Nina Hart').click()],
  ['add an organization', '/organizations', (page) => button(page, 'Add organization').click()],
  ['add a contact', '/contacts', (page) => button(page, 'Add contact').click()],
  ['add a deal', '/deals', (page) => button(page, 'Add deal').click()],
  [
    'a form with every problem',
    '/pipeline',
    async (page) => {
      await button(page, 'Add deal').click()
      await dialog(page).getByRole('button', { name: 'Save' }).click()
      await dialog(page).locator('.field-error').first().waitFor()
    },
  ],
  [
    'nothing found',
    '/',
    async (page) => {
      await page.getByRole('combobox').fill('xyzzy')
      await page.locator('.search-empty').waitFor()
    },
  ],
]

const SAMPLE_SCREENS = [
  ['an organization', '/organizations', openFirst],
  ['a contact', '/contacts', openFirst],
  ['a deal', '/deals', openFirst],
  [
    'a deal two people worked on',
    '/deals',
    async (page) => {
      await page.getByRole('link', { name: /Regional telehealth/ }).click()
      await page.locator('.person-chip').nth(1).waitFor()
    },
  ],
  [
    'contacts, filtered and searched',
    '/contacts',
    async (page) => {
      await page.getByRole('button', { name: /^Lead/ }).click()
      await page.getByRole('searchbox').fill('a')
    },
  ],
  [
    'deals, sorted, none matching',
    '/deals',
    async (page) => {
      await page.getByRole('button', { name: 'Value' }).click()
      await page.getByRole('searchbox').fill('xyzzy')
    },
  ],
  ['deals, sorted by value', '/deals', (page) => page.getByRole('button', { name: 'Value' }).click()],
  [
    'edit a deal, choosing its stage',
    '/deals',
    async (page) => {
      await openFirst(page)
      await button(page, 'Edit').click()
      await dialog(page).getByLabel('Stage').click()
      await page.getByRole('option').first().waitFor()
    },
  ],
  [
    'log an activity',
    '/contacts',
    async (page) => {
      await openFirst(page)
      await button(page, 'Log activity').click()
      await dialog(page).waitFor()
    },
  ],
  [
    'delete an organization',
    '/organizations',
    async (page) => {
      await page.locator('.row-actions button').nth(1).click()
      await dialog(page).getByText('This also deletes').waitFor()
    },
  ],
  [
    'search results',
    '/',
    async (page) => {
      await page.getByRole('combobox').fill('car')
      await page.locator('.search-result').first().waitFor()
    },
  ],
  [
    'hovering a funnel bar',
    '/',
    async (page) => {
      await page.getByTestId('funnel-bar').nth(4).hover()
      await page.getByRole('tooltip').waitFor()
    },
  ],
  ['hovering the revenue chart', '/', (page) => hoverChart(page, 'Revenue won')],
  ['hovering the deals chart', '/', (page) => hoverChart(page, 'Deals won and lost')],
  [
    'a card with the focus',
    '/pipeline',
    async (page) => {
      await page.getByTestId('deal-card').first().focus()
      await page.keyboard.press('Tab')
    },
  ],
  [
    'a card picked up with the keyboard',
    '/pipeline',
    async (page) => {
      await page.getByTestId('deal-card').first().focus()
      await page.keyboard.press('Space')
      await page.locator('.card.overlay').waitFor()
      await page.waitForTimeout(400)
    },
  ],
  [
    'a card held with the mouse',
    '/pipeline',
    async (page) => {
      const box = await page.getByTestId('deal-card').first().boundingBox()
      await page.mouse.move(box.x + 40, box.y + 40)
      await page.mouse.down()
      await page.mouse.move(box.x + 60, box.y + 60, { steps: 4 })
      await page.locator('.card.overlay').waitFor()
      await page.waitForTimeout(400)
    },
  ],
  [
    'a short message',
    '/',
    async (page) => {
      await page.route('**/api/activities/*', (route) => route.abort())
      await page.getByRole('checkbox').first().click()
      await page.locator('[data-sonner-toast][data-mounted="true"]').waitFor()
      await page.waitForTimeout(600)
    },
  ],
]

const SIGNED_OUT_SCREENS = [
  ['signing in', '/'],
  [
    'signing in with nothing typed',
    '/',
    async (page) => {
      await button(page, 'Sign in').click()
      await page.locator('.field-error').first().waitFor()
    },
  ],
]

async function scrollBoard(page) {
  await page.locator('.board-wrap').evaluate((board) => (board.scrollLeft = board.scrollWidth))
}

async function hoverChart(page, name) {
  const box = await page.getByRole('region', { name }).locator('.chart-box').boundingBox()
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2)
  await page.locator('.chart-tip').waitFor()
}

// ---------- taking and comparing the screenshots ----------

// The same moment on both sides, so greetings and "2 hours ago" match.
const NOW = new Date().setHours(14, 10, 0, 0)

async function contextFor(browser, side, { width, mode, signedIn }) {
  const context = await browser.newContext({
    baseURL: `http://localhost:${SIDES[side].web}`,
    viewport: { width, height: 900 },
    reducedMotion: 'reduce',
  })
  await context.addInitScript((theme) => localStorage.setItem('accountable-theme', theme), mode)
  await context.addInitScript(() =>
    window.addEventListener('resize', () => (window.shrank ||= window.innerWidth < 100)),
  )
  if (!signedIn) return context
  const page = await context.newPage()
  await page.goto('/')
  await page.getByLabel('Email').fill('nina@example.com')
  await page.getByLabel('Password').fill('sample-password')
  await page.getByLabel('Password').press('Enter')
  await page.locator('.figs').waitFor()
  await page.close()
  return context
}

/**
 * On a busy computer, Chrome's full-page screenshot now and then makes the window 1px wide for a
 * moment. The branch switches to its phone layout for it, which closes an open menu, so a picture
 * taken then says nothing about a computer's window: take another.
 */
async function shoot(context, screen, nudge) {
  for (let tries = 0; tries < 10; tries += 1) {
    const { picture, shrank } = await shootOnce(context, screen, nudge)
    if (!shrank) return picture
  }
  throw new Error(`${screen[0]}: the window kept shrinking while the picture was taken`)
}

async function shootOnce(context, [name, url, act], nudge) {
  const page = await context.newPage()
  try {
    await page.clock.setFixedTime(NOW)
    await page.goto(url)
    await page.getByRole('heading', { level: 1 }).waitFor()
    await page.waitForLoadState('networkidle')
    await page.getByText('Loading…').waitFor({ state: 'hidden' })
    if (nudge) await page.addStyleTag({ content: 'h1 { position: relative; left: 1px }' })
    await act?.(page)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForLoadState('networkidle')
    const picture = await page.screenshot({ fullPage: true, animations: 'disabled' })
    return { picture, shrank: await page.evaluate(() => window.shrank === true) }
  } catch (error) {
    throw new Error(`${name}: ${error.message}`)
  } finally {
    await page.close()
  }
}

/** Counts the pixels that differ, and draws them, with a browser page doing the decoding. */
async function countDifferences(page, before, after) {
  const { count, picture } = await page.evaluate(
    async (sources) => {
      const pictures = await Promise.all(
        sources.map(async (source) =>
          createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob()),
        ),
      )
      const width = Math.max(...pictures.map((p) => p.width))
      const height = Math.max(...pictures.map((p) => p.height))
      const [a, b] = pictures.map((p) => {
        const draw = new OffscreenCanvas(width, height).getContext('2d')
        draw.drawImage(p, 0, 0)
        return draw.getImageData(0, 0, width, height).data
      })
      const canvas = Object.assign(document.createElement('canvas'), { width, height })
      const draw = canvas.getContext('2d')
      const marks = draw.createImageData(width, height)
      let count = 0
      for (let i = 0; i < a.length; i += 4) {
        const same =
          a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2] && a[i + 3] === b[i + 3]
        if (!same) count += 1
        marks.data.set(same ? [a[i], a[i + 1], a[i + 2], 60] : [255, 0, 80, 255], i)
      }
      draw.putImageData(marks, 0, 0)
      return { count, picture: canvas.toDataURL('image/png').split(',')[1] }
    },
    [before.toString('base64'), after.toString('base64')],
  )
  return { count, picture: Buffer.from(picture, 'base64') }
}

/**
 * Takes a pair again when it differs. Chrome now and then draws a rounded corner a shade off, which
 * two copies of the same code do too, but a real change differs every time.
 */
async function comparePair(page, takePair) {
  let result
  for (let tries = 0; tries < 4; tries += 1) {
    const pngs = await takePair()
    if (pngs[0].equals(pngs[1])) return { pngs, count: 0 }
    result = { pngs, ...(await countDifferences(page, ...pngs)) }
    if (result.count === 0) return result
  }
  return result
}

const fileName = (text) => text.replaceAll(/[^a-z0-9]+/gi, '-')

/** One data set, width and mode: every screen on both sides. Returns what was found. */
async function compareScreens(browser, { data, width, mode }, nudge) {
  const sets = [
    { signedIn: true, screens: data === 'sample' ? [...EVERY_SCREEN, ...SAMPLE_SCREENS] : EVERY_SCREEN },
    { signedIn: false, screens: SIGNED_OUT_SCREENS },
  ]
  const found = []
  const blank = await browser.newPage()
  for (const { signedIn, screens } of sets) {
    const wanted = screens.filter(([name]) => name.includes(ONLY))
    if (!wanted.length) continue
    const [before, after] = await Promise.all(
      Object.keys(SIDES).map((side) => contextFor(browser, side, { width, mode, signedIn })),
    )
    for (const screen of wanted) {
      const label = `${screen[0]}, ${data}, ${width}px, ${mode}`
      const { pngs, count, picture } = await comparePair(blank, () =>
        Promise.all([shoot(before, screen), shoot(after, screen, nudge)]),
      )
      found.push({ label, count })
      if (count === 0) continue
      const file = path.join(OUT, fileName(label))
      writeFileSync(`${file}-before.png`, pngs[0])
      writeFileSync(`${file}-after.png`, pngs[1])
      writeFileSync(`${file}-difference.png`, picture)
      if (!nudge) console.log(`  ! ${label}: ${count} pixels differ`)
    }
    await before.close()
    await after.close()
  }
  await blank.close()
  return found
}

async function compareAll(browser, data, { widths = WIDTHS, modes = MODES, nudge = false } = {}) {
  const jobs = widths.flatMap((width) => modes.map((mode) => ({ data, width, mode })))
  const found = []
  await Promise.all(
    Array.from({ length: WORKERS }, async () => {
      for (let job = jobs.shift(); job; job = jobs.shift())
        found.push(...(await compareScreens(browser, job, nudge)))
    }),
  )
  return found
}

const clearBoth = () => {
  for (const side of Object.keys(SIDES))
    run('uv', ['run', 'python', '-m', 'accountable.cli', 'clear'], {
      ACCOUNTABLE_DB_PATH: dbPath(side),
    })
}

async function selfTest(browser) {
  const same = await compareAll(browser, 'sample')
  const wrong = same.filter((screen) => screen.count > 0)
  console.log(`Two copies of the old code: ${same.length} pairs, ${wrong.length} different.`)
  const nudged = await compareAll(browser, 'sample', { widths: [1440], modes: ['light'], nudge: true })
  const missed = nudged.filter((screen) => screen.count === 0)
  console.log(`A title moved by 1px: noticed on ${nudged.length - missed.length} of ${nudged.length}.`)
  return wrong.length === 0 && missed.length === 0
}

async function compareBranch(browser) {
  const found = await compareAll(browser, 'sample')
  clearBoth()
  found.push(...(await compareAll(browser, 'no data')))
  const different = found.filter((screen) => screen.count > 0)
  console.log(`The branch and the code before it: ${found.length} pairs, ${different.length} different.`)
  if (different.length) console.log(`The pictures are in ${OUT}`)
  return found.length > 0 && different.length === 0
}

let browser
let passed = false
try {
  if (existsSync(WORK)) rmSync(WORK, { recursive: true })
  mkdirSync(OUT, { recursive: true })
  const before = unpackBefore()
  const dist = {
    before: build('before', before),
    after: SELF_TEST ? undefined : build('after', path.join(REPO, 'frontend')),
  }
  dist.after ??= dist.before
  await makeData()
  for (const [side, { api, web }] of Object.entries(SIDES)) {
    startApi(side, api)
    start(
      vite,
      // --bypass-lock: Vite allows one server per project, and yours may be running.
      ['preview', '--outDir', dist[side], '--port', String(web), '--strictPort', '--bypass-lock'],
      { ACCOUNTABLE_API_PORT: String(api), ACCOUNTABLE_E2E: '1' },
      path.join(REPO, 'frontend'),
    )
    await answers(apiUrl(api, '/stages'))
    await answers(`http://localhost:${web}`)
  }
  browser = await chromium.launch({ channel: 'chrome' })
  passed = SELF_TEST ? await selfTest(browser) : await compareBranch(browser)
} finally {
  await browser?.close()
  running.forEach(stop)
}
process.exit(passed ? 0 : 1)
