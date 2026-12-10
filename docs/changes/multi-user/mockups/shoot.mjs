// Loads each mockup into a running Accountable and takes its screenshots, then lays them out
// on one board per mockup, and puts the three dashboards' top bars side by side.
//
//   node docs/changes/multi-user/mockups/shoot.mjs http://localhost:5175
//
// Start the app first, with fresh sample data in a database of its own, for example:
//   ACCOUNTABLE_DB_PATH=/tmp/mock.db uv run uvicorn accountable.main:app --port 8002
//   ACCOUNTABLE_WEB_PORT=5175 ACCOUNTABLE_API_PORT=8002 ACCOUNTABLE_E2E=1 \
//     npm --workspace frontend run dev -- --bypass-lock
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import * as L from 'lucide-react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const here = path.dirname(fileURLToPath(import.meta.url))
const base = process.argv[2] ?? 'http://localhost:5173'

const MOCKUPS = [
  { key: '1-calm', title: 'Mockup 1 · Calm' },
  { key: '2-header-row', title: 'Mockup 2 · Header row' },
  { key: '3-top-panel', title: 'Mockup 3 · Top panel' },
]
const TERM = 'car'
const DEAL = '/deals/6'
const SCREENS = [
  { name: 'dashboard', label: 'Dashboard', url: '/', theme: 'light', steps: ['top'] },
  { name: 'pipeline', label: 'Pipeline', url: '/pipeline', theme: 'light', steps: ['top'] },
  {
    name: 'search',
    label: `Search, after typing "${TERM}"`,
    url: '/',
    theme: 'light',
    steps: ['top', 'search'],
  },
  {
    name: 'menu-dark',
    label: 'The menu, in dark mode',
    url: '/',
    theme: 'dark',
    steps: ['top', 'menu'],
  },
  {
    name: 'record',
    label: 'A deal: who added it, and who added each activity',
    url: DEAL,
    theme: 'light',
    steps: ['top', 'addedBy'],
  },
  { name: 'sign-in', label: 'Sign-in (local mode)', url: '/', theme: 'light', steps: ['signin'] },
]

const svg = (Icon, size = 16) =>
  renderToStaticMarkup(createElement(Icon, { size, 'aria-hidden': 'true' }))
const icons = {
  search: svg(L.Search),
  light: svg(L.Sun),
  dark: svg(L.Moon),
  system: svg(L.Monitor),
  logOut: svg(L.LogOut),
  check: svg(L.Check),
  chevronDown: svg(L.ChevronDown),
  building: svg(L.Building2, 15),
  user: svg(L.User, 15),
  dollar: svg(L.CircleDollarSign, 15),
}

const fontDir = path.resolve(here, '../../../../node_modules/@fontsource/instrument-sans/files')
const font = (weight) =>
  `@font-face { font-family: 'Board'; font-weight: ${weight}; src: url(data:font/woff2;base64,${readFileSync(
    path.join(fontDir, `instrument-sans-latin-${weight}-normal.woff2`),
  ).toString('base64')}) format('woff2'); }`
const BOARD_CSS = `${font(500)} ${font(600)}
  body { margin: 0; padding: 28px; background: #e3eaec; font-family: 'Board', sans-serif; color: #073b4c; }
  h1 { margin: 0 0 18px; font-size: 26px; font-weight: 600; }
  figure { margin: 0; }
  figcaption { font-size: 15px; font-weight: 600; margin-bottom: 8px; }
  img { display: block; border-radius: 10px; box-shadow: 0 2px 10px rgba(7, 59, 76, 0.15); }`

const dataUrl = (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`

async function shoot(browser, mockup, screen) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    colorScheme: screen.theme,
  })
  await context.addInitScript((theme) => localStorage.setItem('accountable-theme', theme), screen.theme)
  const page = await context.newPage()
  await page.goto(base + screen.url)
  await page.locator('.page-header h1').first().waitFor()
  if (screen.url === DEAL) await page.locator('.event').first().waitFor()
  await page.waitForLoadState('networkidle')
  await page.addScriptTag({ path: path.join(here, 'shared.js') })
  await page.addScriptTag({ path: path.join(here, `${mockup.key}.js`) })
  await page.addStyleTag({ content: await page.evaluate(() => window.MOCK.css) })
  for (const step of screen.steps) {
    await page.evaluate(
      async ([name, ctx]) => {
        await window.MOCK[name](ctx)
      },
      [step, { icons, term: TERM, theme: screen.theme }],
    )
  }
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
  const file = path.join(here, `${mockup.key}-${screen.name}.png`)
  await page.screenshot({ path: file })
  await context.close()
  return file
}

async function board(browser, title, tiles, columns, width, out) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
  const figures = tiles
    .map(
      (t) =>
        `<figure><figcaption>${t.label}</figcaption><img src="${dataUrl(t.file)}" style="width:${width}px"></figure>`,
    )
    .join('')
  await page.setContent(`<!doctype html><html><head><style>${BOARD_CSS}
    .grid { display: grid; grid-template-columns: repeat(${columns}, ${width}px); gap: 24px; }
    </style></head><body><h1>${title}</h1><div class="grid">${figures}</div></body></html>`)
  await page.evaluate(() => document.fonts.ready)
  await page.setViewportSize({
    width: 56 + columns * width + (columns - 1) * 24,
    height: 800,
  })
  await page.screenshot({ path: out, fullPage: true })
  await page.close()
}

async function cropTop(browser, file, out) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 330 } })
  await page.setContent(
    `<body style="margin:0"><img src="${dataUrl(file)}" style="display:block"></body>`,
  )
  await page.screenshot({ path: out })
  await page.close()
}

const browser = await chromium.launch({ channel: 'chrome' })
const tops = []
for (const mockup of MOCKUPS) {
  const tiles = []
  for (const screen of SCREENS) {
    tiles.push({ label: screen.label, file: await shoot(browser, mockup, screen) })
  }
  await board(browser, mockup.title, tiles, 2, 846, path.join(here, `${mockup.key}-board.png`))
  const top = path.join(here, `${mockup.key}-top.png`)
  await cropTop(browser, tiles[0].file, top)
  tops.push({ label: mockup.title, file: top })
  console.log(`${mockup.title}: done`)
}
await board(browser, 'The three top bars, side by side', tops, 1, 1440, path.join(here, 'compare-top.png'))
await browser.close()
