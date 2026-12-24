import {
  api,
  expect,
  initialsButton,
  type Page,
  searchBox,
  seed,
  signedOut,
  signIn,
  signInScreen,
  test,
  userMenu,
} from './fixtures'
import { device, isPhone, PHONE, SIZES, sizeName, SMALL_PHONE, TABLET } from './touch'

test.beforeAll(() => seed())

const SECTIONS = [
  { label: 'Organizations', path: '/organizations', heading: 'Organizations' },
  { label: 'Contacts', path: '/contacts', heading: 'Contacts' },
  { label: 'Deals', path: '/deals', heading: 'Deals' },
  { label: 'Pipeline', path: '/pipeline', heading: 'Pipeline' },
  { label: 'Dashboard', path: '/', heading: /^Good (morning|afternoon|evening)$/ },
]

const bar = (page: Page) => page.locator('.top-bar')
const menuButton = (page: Page) => page.getByRole('button', { name: 'Sections' })
const sectionsMenu = (page: Page) => page.getByRole('dialog', { name: 'Sections' })
const searchIcon = (page: Page) =>
  page.getByRole('button', { name: 'Search organizations, contacts and deals' })
const sectionLink = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name, exact: true })

for (const size of SIZES) {
  test.describe(`at ${sizeName(size)}`, () => {
    test.use(device(size))
    const phone = isPhone(size)

    async function openSection(page: Page, name: string) {
      if (phone) await menuButton(page).tap()
      await sectionLink(page, name).tap()
    }

    test('every section opens from the bar, from "Not found" and a record page too', async ({
      page,
    }) => {
      const [deal] = await api.get<{ id: number }[]>('/deals')
      for (const start of ['/nowhere', `/deals/${deal.id}`]) {
        await page.goto(start)
        for (const section of SECTIONS) {
          await openSection(page, section.label)
          await expect(page).toHaveURL(section.path)
          await expect(page.getByRole('heading', { level: 1 })).toHaveText(section.heading)
          await expect(sectionsMenu(page)).toBeHidden()
        }
      }
      if (phone) await menuButton(page).tap()
      await expect(sectionLink(page, 'Dashboard')).toHaveAttribute('aria-current', 'page')
    })

    test('the bar stays in view while the page scrolls', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByTestId('recent-entry').first()).toBeAttached()
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200)
      expect((await bar(page).boundingBox())!.y).toBe(0)
      await expect(initialsButton(page)).toBeInViewport({ ratio: 1 })
    })

    test('the bar is there while a page is still loading', async ({ page }) => {
      let answer!: () => void
      const answered = new Promise<void>((resolve) => (answer = resolve))
      await page.route('**/api/organizations', async (route) => {
        await answered
        await route.continue()
      })
      await page.goto('/organizations')
      await expect(page.getByText('Loading…')).toBeVisible()
      await expect(initialsButton(page)).toBeVisible()
      await openSection(page, 'Deals')
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deals')
      answer()
    })

    test('a search from the bar finds a record and opens it', async ({ page }) => {
      await page.goto('/deals')
      if (size.width < 1100) await searchIcon(page).tap()
      else await searchBox(page).tap()
      await expect(searchBox(page)).toBeFocused()
      await searchBox(page).pressSequentially('harbor')
      const result = page.getByRole('option', { name: /Harbor Heart & Lung Program/ }).first()
      await expect(result).toBeVisible()
      const panel = (await page.locator('.search-results').boundingBox())!
      expect(panel.x).toBeGreaterThanOrEqual(phone ? 16 : 12)
      expect(panel.x + panel.width).toBeLessThanOrEqual(size.width - (phone ? 16 : 12))
      await result.tap()
      await expect(page).toHaveURL(/\/organizations\/\d+$/)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Harbor Heart & Lung Program',
      )
      if (size.width < 1100) await expect(searchBox(page)).toBeHidden()
      else await expect(searchBox(page)).toHaveValue('')
    })

    test.describe('signed out', () => {
      // Its own sign-in: signing out would end the one every other test uses.
      test.use({ storageState: signedOut })

      test('the theme and signing out are under the initials', async ({ page }) => {
        await page.goto('/')
        await signIn(page)
        await initialsButton(page).tap()
        await userMenu(page).getByText('Dark', { exact: true }).tap()
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
        await expect(userMenu(page).getByText('Nina Hart')).toBeVisible()
        await userMenu(page).getByRole('button', { name: 'Sign out' }).tap()
        await expect(signInScreen(page)).toBeVisible()
        await expect(bar(page)).toHaveCount(0)
      })
    })
  })
}

test.describe('the sections menu', () => {
  test.use(device(PHONE))

  test('closes with its cross and with a tap beside it, and goes nowhere', async ({ page }) => {
    await page.goto('/deals')
    await menuButton(page).tap()
    await expect(sectionsMenu(page).getByRole('link')).toHaveText([
      'Dashboard',
      'Organizations',
      'Contacts',
      'Deals',
      'Pipeline',
    ])
    await sectionsMenu(page).getByRole('button', { name: 'Close' }).tap()
    await expect(sectionsMenu(page)).toBeHidden()
    await expect(menuButton(page)).toBeFocused()

    await menuButton(page).tap()
    await page.touchscreen.tap(PHONE.width - 30, 400)
    await expect(sectionsMenu(page)).toBeHidden()
    await expect(page).toHaveURL('/deals')
  })

  test('closes by itself when the window reaches 744px', async ({ page }) => {
    await page.goto('/deals')
    await menuButton(page).tap()
    await page.setViewportSize({ width: 744, height: 844 })
    await expect(sectionsMenu(page)).toBeHidden()
    await expect(sectionLink(page, 'Deals')).toBeVisible()
  })
})

for (const width of [744, 819, TABLET.width]) {
  test.describe(`at ${width}px wide`, () => {
    test.use(device({ width, height: 1133 }))

    test('the sections don’t touch the search icon', async ({ page }) => {
      await page.goto('/')
      const last = (await sectionLink(page, 'Pipeline').boundingBox())!
      const icon = (await searchIcon(page).boundingBox())!
      expect(icon.x - (last.x + last.width)).toBeGreaterThanOrEqual(4)
      for (const { label } of SECTIONS) {
        const link = sectionLink(page, label)
        expect(await link.evaluate((el) => el.scrollWidth <= el.clientWidth), label).toBe(true)
      }
    })
  })
}

test.describe('signed out on a small phone', () => {
  test.use({ ...device(SMALL_PHONE), storageState: signedOut })

  test('signing in works in one column, with nothing cut off', async ({ page }) => {
    await page.goto('/')
    await expect(signInScreen(page)).toBeVisible()
    await expect(page.getByText('Every customer, deal and follow-up')).toBeHidden()
    const panel = (await page.locator('.sign-in-panel').boundingBox())!
    expect(panel.x).toBe(16)
    expect(panel.width).toBe(SMALL_PHONE.width - 32)
    // Against the size asked for: a phone zooms out quietly when a page is too wide.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(SMALL_PHONE.width)
    await signIn(page)
    await expect(menuButton(page)).toBeVisible()
  })
})
