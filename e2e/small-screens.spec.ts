// Every screen, form, dialog and menu at the four sizes: nothing wider than the window, cut off,
// broken in the middle of a word or a figure, or too small to tap. One test walks through all of them at each
// size, since opening the app for every screen would take several times as long.
import {
  api,
  clear,
  expect,
  initialsButton,
  type Mode,
  type Page,
  searchBox,
  seed,
  signedOut,
  startIn,
  test,
  userMenu,
} from './fixtures'
import { device, isPhone, PHONE, SIZES, sizeName, smallTargets, TABLET } from './touch'

type Size = (typeof SIZES)[number]
type Deal = { id: number; organization_id: number; contact_id: number }

const TABLES = ['/organizations', '/contacts', '/deals']

/** Text that's cut off, off the screen, or with a word or a figure broken across lines. */
function textFaults(page: Page, size: Size) {
  return page.evaluate((asked) => {
    const range = document.createRange()

    const isCutOff = (element: Element) =>
      getComputedStyle(element).overflowX !== 'visible' && element.scrollWidth > element.clientWidth

    const scrollsSideways = (element: Element | null): boolean =>
      element !== null &&
      (/auto|scroll/.test(getComputedStyle(element).overflowX) ||
        scrollsSideways(element.parentElement))
    function isOffScreen(text: Text) {
      range.selectNodeContents(text)
      const { left, right } = range.getBoundingClientRect()
      return (left < 0 || right > asked.width + 0.5) && !scrollsSideways(text.parentElement)
    }

    // Words, emails and figures: anything between two spaces.
    const brokenWords = (text: Text) =>
      [...text.data.matchAll(/\S+/g)].filter(({ index, 0: word }) => {
        range.setStart(text, index)
        range.setEnd(text, index + word.length)
        return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size > 1
      })

    const faults: string[] = []
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (texts.nextNode()) {
      const text = texts.currentNode as Text
      const element = text.parentElement!
      const hidden = !element.checkVisibility() || element.closest('.visually-hidden')
      if (hidden || !text.data.trim()) continue
      if (isCutOff(element)) faults.push(`cut off: "${text.data}"`)
      if (isOffScreen(text)) faults.push(`off the screen: "${text.data}"`)
      for (const [word] of brokenWords(text)) faults.push(`broken across lines: "${word}"`)
    }
    return faults
  }, size)
}

/** Safari on an iPhone zooms in on a field with text under 16px. */
const smallFields = (page: Page) =>
  page.locator('input:visible, textarea:visible, .select-trigger:visible').evaluateAll((fields) =>
    fields
      .filter((field) => !field.matches('.visually-hidden'))
      .map((field) => ({ id: field.id, pixels: parseFloat(getComputedStyle(field).fontSize) }))
      .filter(({ pixels }) => pixels < 16)
      .map(({ id, pixels }) => `a field with ${pixels}px text: "${id}"`),
  )

/** Not compared with the window: a phone's browser zooms out when a page is too wide. */
async function tooWide(page: Page, size: Size) {
  const width = await page.evaluate(() =>
    Math.max(document.documentElement.scrollWidth, window.innerWidth),
  )
  return width > size.width ? [`the page is ${width}px wide`] : []
}

/** `area` is what can be tapped: the whole page, or the dialog or menu over it. */
async function expectNoFaults(page: Page, size: Size, screen: string, area = page.locator('body')) {
  // Two frames, for anything that measures itself after it's drawn.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
  const faults = [
    ...(await tooWide(page, size)),
    ...(await textFaults(page, size)),
    ...(await smallFields(page)),
    ...(await smallTargets(area)).map((target) => `too small to tap: ${target}`),
  ]
  expect(faults, screen).toEqual([])
}

async function openPage(page: Page, address: string) {
  await page.goto(address)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText('Loading…')).toHaveCount(0)
}

const closeDialog = async (page: Page) => {
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

async function checkPages(page: Page, size: Size, addresses: string[]) {
  for (const address of addresses) {
    await openPage(page, address)
    await expectNoFaults(page, size, address)
  }
}

/** Each form that adds something, from its page's button, with its messages for required fields. */
async function checkForms(page: Page, size: Size, dealPage: string | null) {
  for (const { address, opens } of [
    { address: '/organizations', opens: 'Add organization' },
    { address: '/contacts', opens: 'Add contact' },
    { address: '/deals', opens: 'Add deal' },
    ...(dealPage
      ? [
          { address: dealPage, opens: 'Log activity' },
          { address: dealPage, opens: 'Edit' },
          { address: dealPage, opens: 'Delete' },
        ]
      : []),
  ]) {
    await openPage(page, address)
    await page.getByRole('button', { name: opens, exact: true }).first().tap()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    const save = dialog.getByRole('button', { name: 'Save' })
    if (opens.startsWith('Add')) await save.tap()
    await expectNoFaults(page, size, `${opens}, from ${address}`, dialog)
    await closeDialog(page)
  }
}

/** The lists and menus that open over a page. */
async function checkMenus(page: Page, size: Size, hasData: boolean) {
  await openPage(page, '/')
  await initialsButton(page).tap()
  await expectNoFaults(page, size, 'the menu under the initials', userMenu(page))
  await closeDialog(page)

  if (isPhone(size)) {
    await page.getByRole('button', { name: 'Sections', exact: true }).tap()
    await expectNoFaults(page, size, 'the sections menu', page.getByRole('dialog'))
    await closeDialog(page)
  }

  if (size.width < 1100) await page.getByRole('button', { name: /^Search organizations/ }).tap()
  await searchBox(page).fill('car')
  await expect(
    page
      .getByRole('option')
      .or(page.getByText(/^No matches/))
      .first(),
  ).toBeVisible()
  await expectNoFaults(page, size, 'the search results', page.locator('.search-results'))
  if (!hasData) return

  await openPage(page, '/pipeline')
  await page
    .getByRole('button', { name: /^Move / })
    .first()
    .tap()
  await expectNoFaults(page, size, 'the Move list', page.getByRole('dialog'))
  await closeDialog(page)

  await openPage(page, '/deals')
  await page.getByRole('button', { name: 'Add deal', exact: true }).tap()
  await page.getByRole('dialog').getByLabel('Stage').tap()
  await expectNoFaults(page, size, 'an open field’s list', page.getByRole('listbox'))
}

async function recordPages() {
  const [deal] = await api.get<Deal[]>('/deals')
  return [
    `/organizations/${deal.organization_id}`,
    `/contacts/${deal.contact_id}`,
    `/deals/${deal.id}`,
  ]
}

const LOOKS: { size: Size; mode: Mode }[] = [
  ...SIZES.map((size) => ({ size, mode: 'light' as const })),
  { size: PHONE, mode: 'dark' },
  { size: TABLET, mode: 'dark' },
]

for (const { size, mode } of LOOKS) {
  test.describe(`at ${sizeName(size)}, in ${mode} mode`, () => {
    test.use(device(size))
    // Each walks through more than a dozen screens.
    test.describe.configure({ timeout: 120_000 })

    test('every screen, form and menu fits, with the sample data', async ({ page }) => {
      seed()
      await startIn(page, mode)
      const records = await recordPages()
      await checkPages(page, size, [
        '/',
        '/pipeline',
        ...TABLES,
        ...records,
        '/deals/abc',
        '/nowhere',
      ])
      await checkForms(page, size, records[2])
      await checkMenus(page, size, true)
    })

    test('every screen, form and menu fits, with no data', async ({ page }) => {
      clear()
      await startIn(page, mode)
      await checkPages(page, size, ['/', '/pipeline', ...TABLES])
      await checkForms(page, size, null)
      await checkMenus(page, size, false)
    })

    test.describe('signed out', () => {
      test.use({ storageState: signedOut })

      test('the sign-in screen fits, with an error on it too', async ({ page, allowProblems }) => {
        allowProblems(/401/)
        await startIn(page, mode)
        await openPage(page, '/')
        await expectNoFaults(page, size, 'the sign-in screen')
        await page.getByLabel('Email').fill('nina@example.com')
        await page.getByLabel('Password').fill('not-the-password')
        await page.getByRole('button', { name: 'Sign in' }).tap()
        await expect(page.getByRole('alert')).toBeVisible()
        await expectNoFaults(page, size, 'the sign-in screen with an error')
      })
    })
  })
}
