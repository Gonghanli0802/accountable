// Draws the three mockups on the running app and takes their screenshots. It only changes what the
// browser shows. It adds two deals, so run it against a database of its own, never your own:
//
//   ACCOUNTABLE_DB_PATH=/tmp/mock.db uv run uvicorn accountable.main:app --port 8011
//   ACCOUNTABLE_WEB_PORT=5184 ACCOUNTABLE_API_PORT=8011 ACCOUNTABLE_E2E=1 npm --workspace frontend run dev -- --bypass-lock
//   node docs/changes/adptive-view/mockups/shoot.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import * as tabBar from './1-tab-bar.mjs'
import * as topBar from './2-top-bar.mjs'
import * as searchFirst from './3-search-first.mjs'
import { prepare, sharedCss } from './shared.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const WEB = process.env.MOCK_WEB ?? 'http://localhost:5184'
const API = process.env.MOCK_API ?? 'http://127.0.0.1:8011/api'
const STAGES = JSON.parse(
  readFileSync(path.join(HERE, '../../../../shared/stages.json'), 'utf8'),
)
const MOCKUPS = [
  { file: '1-tab-bar', ...tabBar },
  { file: '2-top-bar', ...topBar },
  { file: '3-search-first', ...searchFirst },
]
// What Safari leaves for the page once its own bars are on the screen (drawn in the boards).
const SIZES = {
  iphone: { width: 390, height: 664 },
  ipad: { width: 820, height: 1106 },
  'ipad-side': { width: 1180, height: 746 },
}
const OPEN_STAGE = 'demo'
const EXTRA_DEALS = [
  ['Telehealth class add-on', 26000, 45],
  ['Balance program license', 41000, 70],
]

async function addDeals() {
  const signIn = await fetch(`${API}/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'nina@example.com', password: 'sample-password' }),
  })
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${(await signIn.json()).token}`,
  }
  const deals = await (await fetch(`${API}/deals`, { headers })).json()
  const contacts = await (await fetch(`${API}/contacts`, { headers })).json()
  for (const [i, [name, value, days]] of EXTRA_DEALS.entries()) {
    if (deals.some((d) => d.name === name)) continue
    const contact = contacts.filter((c) => c.organization_id)[i * 4]
    const close = new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
    const reply = await fetch(`${API}/deals`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name,
        value,
        close_date: close,
        probability: 20,
        stage: OPEN_STAGE,
        organization_id: contact.organization_id,
        contact_id: contact.id,
      }),
    })
    if (!reply.ok) throw new Error(`Adding ${name}: ${await reply.text()}`)
  }
}

/** Runs in the page: the pipeline at one stage, and the Move list when it's asked for. */
function showStage({ stage, list }) {
  const { make, stageList, phone } = window.mock
  const column = document.querySelector(`.col[data-stage="${stage}"]`)
  const wrap = document.querySelector('.board-wrap')
  if (phone) {
    wrap.scrollLeft += column.getBoundingClientRect().left - 16
    const chips = [...document.querySelectorAll('.strip-chip')]
    const chip = chips[[...document.querySelectorAll('.col')].indexOf(column)]
    chip.classList.add('on')
    chip.parentElement.scrollLeft = chip.offsetLeft - 120
  }
  if (!list) return
  const button = column.querySelector('.mock-move')
  const name = column.querySelector('.card-name').firstChild.textContent
  const sheet = make(
    `<div class="mock-list"><h2>Move ${name}</h2><p>Pick a stage. It goes to the top.</p>${stageList(stage)}</div>`,
  )
  document.body.append(make('<div class="mock-dim"></div>'), sheet)
  const style = getComputedStyle(sheet)
  if (style.width !== '300px') return
  // A list that opens at its button, below it or above it, wherever it fits.
  document.querySelector('.mock-dim').remove()
  const at = button.getBoundingClientRect()
  const height = sheet.offsetHeight
  if (phone) {
    sheet.style.top = `${Math.max(8, at.top - 6 - height)}px`
    sheet.style.left = `${Math.min(at.left, window.innerWidth - 312)}px`
    return
  }
  // On an iPad it opens beside the card, so the card stays in view.
  const card = button.closest('.card').getBoundingClientRect()
  sheet.style.top = `${Math.min(card.top, window.innerHeight - height - 12)}px`
  sheet.style.left = `${card.right + 312 < window.innerWidth ? card.right + 8 : card.left - 308}px`
}

const SHOTS = {
  iphone: [
    ['dashboard', '/', 'Dashboard'],
    ['funnel', '/', 'Dashboard, scrolled to the funnel'],
    ['pipeline', '/pipeline', 'Pipeline, one stage at a time'],
    ['move', '/pipeline', 'After tapping Move'],
    ['deals', '/deals', 'Deals, swiped across a little'],
    ['deal', '/deals/2', "A deal's page"],
    ['extra', '/', ''],
    ['sign-in', '/', 'Signing in'],
  ],
  ipad: [
    ['dashboard', '/', 'Dashboard'],
    ['pipeline', '/pipeline', 'Pipeline'],
    ['deal', '/deals/2', "A deal's page"],
  ],
  'ipad-side': [
    ['dashboard', '/', 'Dashboard, on its side'],
    ['move', '/pipeline', 'Pipeline on its side, after tapping Move'],
  ],
}

async function shoot(context, mockup, shot, url) {
  const page = await context.newPage()
  // The same time of day in every screenshot, so the greeting matches.
  await page.clock.setFixedTime(new Date().setHours(14, 10, 0, 0))
  await page.goto(WEB + url)
  await page
    .locator(shot === 'sign-in' ? '.sign-in-panel' : '.figs, .strip, .table, .record-grid')
    .first()
    .waitFor()
  await page.waitForLoadState('networkidle')
  await page.addStyleTag({ content: sharedCss + mockup.css })
  await page.evaluate(prepare, { stages: STAGES })
  await page.evaluate(mockup.arrange, { page: shot })
  if (shot === 'pipeline' || shot === 'move')
    await page.evaluate(showStage, { stage: OPEN_STAGE, list: shot === 'move' })
  if (shot === 'deals')
    await page.evaluate(() => {
      document.querySelector('.table-panel').scrollLeft = 96
      document.body.classList.add('mock-swiped')
    })
  if (shot === 'search' || (shot === 'extra' && mockup.file !== '2-top-bar')) {
    await page.evaluate(() => document.body.classList.add('mock-searching'))
    await page.locator('.header-search input').fill('car')
    await page.locator('.search-result').first().waitFor()
  }
  // The charts redraw at their new width, with a short animation.
  await page.waitForTimeout(900)
  if (shot === 'funnel')
    await page.evaluate(() => {
      const bar = document.querySelector('.mock-top')?.offsetHeight ?? 0
      const top = document.querySelector('[aria-label="Sales funnel"]').getBoundingClientRect().top
      window.scrollTo(0, top - bar - 12)
    })
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  if (wide > 0) console.log(`  ! ${mockup.file} ${shot}: the page is ${wide}px too wide`)
  const png = await page.screenshot()
  await page.close()
  return png
}

const image = (png) => `data:image/png;base64,${png.toString('base64')}`
const CAPTIONS = { '2-top-bar': 'The menu, open', other: 'Searching for "car"' }

/** An iPhone or iPad around a screenshot, with Safari's own bars drawn in grey. */
function device(kind, png, caption, width) {
  const scale = width / SIZES[kind].width
  const bars = {
    iphone: [47, '<div class="address">accountable.onrender.com</div>', 100],
    ipad: [74, '', 0],
    'ipad-side': [74, '', 0],
  }[kind]
  const [top, foot, footHeight] = bars
  const topInside =
    kind === 'iphone' ? '<b>9:41</b>' : '<div class="address">accountable.onrender.com</div>'
  return `<figure style="width:${width}px"><div class="device ${kind}">
    <div class="safari" style="height:${top * scale}px">${topInside}</div>
    <img src="${image(png)}" style="width:100%">
    ${footHeight ? `<div class="safari" style="height:${footHeight * scale}px">${foot}</div>` : ''}
  </div><figcaption>${caption}</figcaption></figure>`
}

async function board(browser, file, heading, text, body, width) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, deviceScaleFactor: 1.5 })
  await page.goto(WEB)
  await page.locator('.sign-in-panel').waitFor()
  await page.evaluate(
    ([html]) => {
      document.body.innerHTML = html
    },
    [
      `<style>
        body { background: #dfe6e8; color: #073b4c; margin: 0; }
        .board-sheet { padding: 36px; font-family: 'Instrument Sans', sans-serif; }
        .board-sheet h1 { font-size: 34px; font-weight: 600; margin: 0 0 4px; }
        .board-sheet > p { font-size: 18px; color: #45616b; margin: 0 0 26px; }
        .board-sheet h2 { font-size: 22px; font-weight: 600; margin: 0 0 14px; }
        .devices { display: flex; flex-wrap: wrap; gap: 30px; margin-bottom: 30px; align-items: flex-start; }
        figure { margin: 0; } figcaption { text-align: center; font-size: 16px; font-weight: 600; margin-top: 10px; }
        .device { border: 9px solid #10242c; border-radius: 40px; overflow: hidden; background: #f7f7f8; }
        .device.ipad, .device.ipad-side { border-radius: 24px; border-width: 12px; }
        .device img { display: block; }
        .safari { background: #f1f1f3; color: #6b6b70; display: flex; align-items: center; justify-content: center; font-size: 13px; }
        .safari b { margin-right: auto; padding-left: 30px; color: #222; font-size: 15px; }
        .address { background: #fff; border-radius: 12px; padding: 9px 0; width: 82%; text-align: center; }
        .ipad .address, .ipad-side .address { width: 46%; padding: 5px 0; }
      </style><div class="board-sheet"><h1>${heading}</h1><p>${text}</p>${body}</div>`,
    ],
  )
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(200)
  await page.screenshot({ path: path.join(HERE, file), fullPage: true })
  await page.close()
  console.log('drew', file)
}

await addDeals()
const browser = await chromium.launch({ channel: 'chrome' })
const signedIn = await browser.newContext()
const first = await signedIn.newPage()
await first.goto(WEB)
await first.getByLabel('Email').fill('nina@example.com')
await first.getByLabel('Password').fill('sample-password')
await first.getByLabel('Password').press('Enter')
await first.locator('.figs').waitFor()
const storageState = await signedIn.storageState()
await signedIn.close()

const only = process.argv[2]
const overview = []
for (const mockup of MOCKUPS.filter((m) => !only || m.file.startsWith(only))) {
  const pngs = {}
  for (const [kind, shots] of Object.entries(SHOTS)) {
    const options = { viewport: SIZES[kind], deviceScaleFactor: 2, hasTouch: true }
    const context = await browser.newContext({ ...options, storageState })
    const signedOut = await browser.newContext(options)
    for (const [shot, url] of shots) {
      const png = await shoot(shot === 'sign-in' ? signedOut : context, mockup, shot, url)
      pngs[`${kind}-${shot}`] = png
      if (kind !== 'ipad-side' && ['dashboard', 'pipeline'].includes(shot))
        writeFileSync(path.join(HERE, `${mockup.file}-${kind}-${shot}.png`), png)
    }
    await context.close()
    await signedOut.close()
  }
  const draw = (kind, width) =>
    SHOTS[kind]
      .map(([shot, , caption]) =>
        device(
          kind,
          pngs[`${kind}-${shot}`],
          shot === 'extra' ? (CAPTIONS[mockup.file] ?? CAPTIONS.other) : caption,
          width,
        ),
      )
      .join('')
  await board(
    browser,
    `${mockup.file}-iphone-board.png`,
    `${mockup.title} on an iPhone`,
    mockup.summary,
    `<div class="devices">${draw('iphone', 390)}</div>`,
    1722,
  )
  await board(
    browser,
    `${mockup.file}-ipad-board.png`,
    `${mockup.title} on an iPad`,
    mockup.summary,
    `<div class="devices">${draw('ipad', 580)}</div><div class="devices">${draw('ipad-side', 885)}</div>`,
    1872,
  )
  overview.push(
    `<section style="width:800px"><h2>${mockup.title}</h2><div class="devices">${device('iphone', pngs['iphone-dashboard'], 'iPhone dashboard', 300)}${device('iphone', pngs['iphone-pipeline'], 'iPhone pipeline', 300)}</div><div class="devices">${device('ipad', pngs['ipad-dashboard'], 'iPad dashboard', 630)}</div></section>`,
  )
}
// What mockup 2's own boards leave out: the search opened from its icon, and dark mode.
if (!only || only === '2') {
  const more = async (kind, shot, url, theme) => {
    const context = await browser.newContext({
      viewport: SIZES[kind],
      deviceScaleFactor: 2,
      hasTouch: true,
      storageState,
    })
    await context.addInitScript((value) => localStorage.setItem('accountable-theme', value), theme)
    const png = await shoot(context, MOCKUPS[1], shot, url)
    await context.close()
    return png
  }
  const phones = [
    ['search', '/', 'light', 'Searching for "car"'],
    ['dashboard', '/', 'dark', 'Dashboard, dark mode'],
    ['pipeline', '/pipeline', 'dark', 'Pipeline, dark mode'],
    ['extra', '/', 'dark', 'The menu, dark mode'],
  ]
  const tablets = [
    ['search', '/', 'light', 'Searching for "car", upright'],
    ['dashboard', '/', 'dark', 'Dashboard, dark mode'],
    ['pipeline', '/pipeline', 'dark', 'Pipeline, dark mode'],
  ]
  const row = async (kind, shots, width) => {
    const devices = []
    for (const [shot, url, theme, caption] of shots)
      devices.push(device(kind, await more(kind, shot, url, theme), caption, width))
    return `<div class="devices">${devices.join('')}</div>`
  }
  await board(
    browser,
    '2-top-bar-more-board.png',
    '2. Top bar: searching, and dark mode',
    'The search opens from its icon across the whole bar. Dark mode uses the colors Accountable already has.',
    (await row('iphone', phones, 390)) + (await row('ipad', tablets, 525)),
    1722,
  )
}
if (!only)
  await board(
    browser,
    'compare.png',
    'The three mockups side by side',
    'The same data in each. Only the arrangement differs.',
    `<div style="display:flex;gap:20px">${overview.join('')}</div>`,
    2110,
  )
await browser.close()
