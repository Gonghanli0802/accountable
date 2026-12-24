import { expect, type Page, searchBox, seed, test } from './fixtures'
import { device } from './touch'

test.beforeAll(() => seed())

type Size = { width: number; height: number }

/** Turning a device, or making a window narrower, each way: the layouts either side differ. */
const CHANGES: { name: string; from: Size; to: Size }[] = [
  {
    name: 'a phone turned on its side',
    from: { width: 390, height: 844 },
    to: { width: 844, height: 390 },
  },
  {
    name: 'an iPad turned on its side',
    from: { width: 820, height: 1180 },
    to: { width: 1180, height: 820 },
  },
  {
    name: 'a 13-inch iPad turned upright',
    from: { width: 1366, height: 1024 },
    to: { width: 1024, height: 1366 },
  },
  {
    name: 'a window from 1279px to 1280px',
    from: { width: 1279, height: 800 },
    to: { width: 1280, height: 800 },
  },
]

/** Leaves a mark in the page that a reload would wipe. */
const markPage = (page: Page) => page.evaluate(() => (document.documentElement.dataset.mark = 'on'))
const expectNoReload = (page: Page) =>
  expect(page.locator('html')).toHaveAttribute('data-mark', 'on')

for (const { name, from, to } of CHANGES) {
  test.describe(name, () => {
    test.use(device(from))

    test('the search keeps its text', async ({ page }) => {
      await page.goto('/deals')
      await markPage(page)
      if (from.width < 1100) await page.getByRole('button', { name: /^Search organizations/ }).tap()
      await searchBox(page).fill('harbor')
      for (const size of [to, from]) {
        await page.setViewportSize(size)
        await expect(searchBox(page)).toHaveValue('harbor')
      }
      await expectNoReload(page)
    })

    test('the pipeline keeps its stage', async ({ page }) => {
      await page.goto('/pipeline')
      await markPage(page)
      const stages = page.getByRole('group', { name: 'Stages' })
      const lost = page.getByRole('region', { name: 'Lost', exact: true })
      if (from.width < 744) {
        await stages.getByRole('button', { name: /^Lost, / }).tap()
        await expect(lost).toBeInViewport({ ratio: 0.9 })
      }
      for (const size of [to, from]) {
        await page.setViewportSize(size)
        await expect(page.getByTestId('deal-card')).toHaveCount(12)
      }
      if (from.width < 744) {
        await expect(stages.locator('[aria-current]')).toHaveAccessibleName(/^Lost, /)
        await expect(lost).toBeInViewport({ ratio: 0.9 })
      }
      await expectNoReload(page)
    })

    test('a half-filled form stays open, with what was typed', async ({ page }) => {
      await page.goto('/deals')
      await markPage(page)
      await page.getByRole('button', { name: 'Add deal' }).tap()
      const dialog = page.getByRole('dialog', { name: 'Add deal' })
      await dialog.getByLabel('Name').fill('Half a deal')
      await dialog.getByLabel('Value (USD)').fill('1200')
      for (const size of [to, from]) {
        await page.setViewportSize(size)
        await expect(dialog.getByLabel('Name')).toHaveValue('Half a deal')
        await expect(dialog.getByLabel('Value (USD)')).toHaveValue('1200')
        await expect(dialog.getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 1 })
      }
      await expectNoReload(page)
    })
  })
}
