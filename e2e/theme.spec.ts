import {
  api,
  expect,
  initialsButton,
  pickTheme,
  seed,
  startIn,
  test,
  userMenu,
  type Page,
} from './fixtures'

test.beforeAll(() => seed())

// The colors from "Colors" in docs/spec.md, as the browser reports them.
const LIGHT_PAGE = 'rgb(240, 244, 245)'
const MIDNIGHT = 'rgb(7, 59, 76)'
const DARK_RAIL = 'rgb(10, 14, 16)'
const DARK_PAGE = 'rgb(15, 20, 22)'
const DARK_PANEL = 'rgb(23, 30, 33)'
const DARK_POPOVER = 'rgb(35, 45, 49)'
const DARK_LINE = 'rgb(38, 50, 54)'
const DARK_SECONDARY = 'rgb(152, 166, 171)'
const DARK_INK = 'rgb(220, 227, 229)'

const html = (page: Page) => page.locator('html')
const body = (page: Page) => page.locator('body')
const rail = (page: Page) => page.getByRole('navigation', { name: 'Sections' })

async function expectDark(page: Page) {
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  await expect(body(page)).toHaveCSS('background-color', DARK_PAGE)
}

async function expectLight(page: Page) {
  await expect(html(page)).not.toHaveAttribute('data-theme', 'dark')
  await expect(body(page)).toHaveCSS('background-color', LIGHT_PAGE)
}

test('the menu switches between light and dark, and stays open after a pick', async ({ page }) => {
  await page.goto('/')
  await expectLight(page)
  await expect(rail(page)).toHaveCSS('background-color', MIDNIGHT)

  await initialsButton(page).click()
  const theme = userMenu(page).getByRole('radiogroup', { name: 'Theme' })
  await expect(theme.getByRole('radio', { name: 'Light' })).toBeChecked()
  await theme.getByText('Dark', { exact: true }).click()
  await expectDark(page)
  await expect(userMenu(page)).toBeVisible()
  await expect(userMenu(page)).toHaveCSS('background-color', DARK_POPOVER)
  await expect(page.locator('.panel').first()).toHaveCSS('background-color', DARK_PANEL)
  await expect(rail(page)).toHaveCSS('background-color', DARK_RAIL)

  await theme.getByText('Light', { exact: true }).click()
  await expectLight(page)
  await expect(rail(page)).toHaveCSS('background-color', MIDNIGHT)
})

test("System follows the device's setting, and its changes, without a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expectLight(page)
  await pickTheme(page, 'System')
  await expectDark(page)
  await page.emulateMedia({ colorScheme: 'light' })
  await expectLight(page)
  await page.emulateMedia({ colorScheme: 'dark' })
  await expectDark(page)

  // Picking Light stops following the device.
  await pickTheme(page, 'Light')
  await expectLight(page)
  await page.emulateMedia({ colorScheme: 'light' })
  await page.emulateMedia({ colorScheme: 'dark' })
  await expectLight(page)
})

test('the choice is remembered after a reload and in a new page', async ({ page, context }) => {
  await page.goto('/deals')
  await pickTheme(page, 'Dark')
  await page.reload()
  await expectDark(page)

  const another = await context.newPage()
  await another.goto('/')
  await expectDark(another)
  await another.close()

  await pickTheme(page, 'Light')
  await page.reload()
  await expectLight(page)
})

test('dark mode is set before the app runs, so the page never flashes light', async ({
  page,
  allowProblems,
}) => {
  allowProblems(/ERR_FAILED|Failed to load/)
  await startIn(page, 'dark')
  // Without the app's script there's no React and no CSS: only index.html's inline script runs.
  await page.route('**/src/main.tsx', (route) => route.abort())
  await page.goto('/')
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  await expect(html(page)).toHaveCSS('color-scheme', 'dark')
  await expect(page.getByRole('navigation', { name: 'Sections' })).toHaveCount(0)
})

test('System on a dark device is set before the app runs too', async ({ page, allowProblems }) => {
  allowProblems(/ERR_FAILED|Failed to load/)
  await page.emulateMedia({ colorScheme: 'dark' })
  await startIn(page, 'system')
  await page.route('**/src/main.tsx', (route) => route.abort())
  await page.goto('/')
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  await expect(html(page)).toHaveCSS('color-scheme', 'dark')
})

test.describe('in dark mode', () => {
  test.beforeEach(({ page }) => startIn(page, 'dark'))

  test('dialogs, menus, messages and charts use their dark colors', async ({ page }) => {
    await page.goto('/')
    const revenue = page.getByRole('region', { name: 'Revenue won' })
    await expect(revenue.locator('.recharts-cartesian-grid-horizontal line').first()).toHaveCSS(
      'stroke',
      DARK_LINE,
    )
    await expect(revenue.locator('.recharts-cartesian-axis-tick-value').first()).toHaveCSS(
      'fill',
      DARK_SECONDARY,
    )

    await page.goto('/deals')
    await page.getByRole('button', { name: 'Add deal' }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toHaveCSS('background-color', DARK_PANEL)
    await dialog.getByLabel('Stage').click()
    await expect(page.getByRole('listbox')).toHaveCSS('background-color', DARK_POPOVER)
    await page.getByRole('option', { name: 'Demo', exact: true }).click()
    await page.keyboard.press('Escape')

    const org = (await api.get<{ id: number }[]>('/organizations'))[0]
    await page.goto(`/organizations/${org.id}`)
    await page.getByRole('button', { name: 'Edit' }).first().click()
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
    const message = page.locator('[data-sonner-toast]')
    await expect(message).toContainText('Organization saved')
    await expect(message).toHaveCSS('background-color', DARK_POPOVER)
    await expect(message).toHaveCSS('color', DARK_INK)
  })

  test('the theme is in the menu on every page, record and "Not found" pages included', async ({
    page,
  }) => {
    const deal = (await api.get<{ id: number }[]>('/deals'))[0]
    for (const path of [
      '/',
      '/organizations',
      '/contacts',
      '/deals',
      '/pipeline',
      `/deals/${deal.id}`,
      '/no-such-page',
    ]) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await initialsButton(page).click()
      await expect(userMenu(page).getByRole('radio', { name: 'Dark' }), path).toBeChecked()
      await page.keyboard.press('Escape')
    }
  })

  test('switching mode keeps what was typed', async ({ page }) => {
    await page.goto('/contacts')
    const search = page.getByLabel('Search contacts')
    await search.fill('Okafor')
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await pickTheme(page, 'Light')
    await expectLight(page)
    await expect(search).toHaveValue('Okafor')
    await expect(page.locator('tbody tr')).toHaveCount(1)
  })
})
