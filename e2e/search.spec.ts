import { apiAs, expect, searchBox, seed, test, uid, type Page } from './fixtures'

test.beforeAll(() => seed())

const results = (page: Page) => page.getByRole('listbox', { name: 'Search results' })

test('finds an organization, a contact and a deal by part of a name typed in capitals', async ({
  page,
}) => {
  await page.goto('/')
  await searchBox(page).fill('CAR')
  await expect(results(page).getByRole('group')).toHaveCount(3)
  await expect(results(page).getByRole('option')).toHaveText([
    /^Lakeside Cardiac RehabCardiac rehab/,
    /^Ben Carter/,
    /^Core cardiac rehab license/,
  ])
  await expect(results(page).locator('b')).toHaveText(['Car', 'Car', 'car'])

  await results(page)
    .getByRole('option', { name: /Ben Carter/ })
    .click()
  await expect(page).toHaveURL(/\/contacts\/\d+$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ben Carter')
  await expect(searchBox(page)).toHaveValue('')
  await expect(results(page)).toBeHidden()
})

test('the arrow keys and Enter open the chosen record and empty the box', async ({ page }) => {
  await page.goto('/pipeline')
  await searchBox(page).fill('car')
  await expect(results(page).getByRole('option')).toHaveCount(3)
  await expect(page.getByRole('option', { selected: true })).toContainText('Lakeside Cardiac Rehab')

  await searchBox(page).press('ArrowDown')
  await searchBox(page).press('ArrowDown')
  await expect(page.getByRole('option', { selected: true })).toContainText(
    'Core cardiac rehab license',
  )
  await searchBox(page).press('Enter')
  await expect(page).toHaveURL(/\/deals\/\d+$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Core cardiac rehab license')
  await expect(searchBox(page)).toHaveValue('')
})

test('Escape closes the results and keeps the text', async ({ page }) => {
  await page.goto('/organizations')
  await searchBox(page).fill('lake')
  await expect(results(page)).toBeVisible()
  await searchBox(page).press('Escape')
  await expect(results(page)).toBeHidden()
  await expect(searchBox(page)).toHaveValue('lake')
  await expect(searchBox(page)).toBeFocused()
})

test('says when nothing matches', async ({ page }) => {
  await page.goto('/')
  await searchBox(page).fill('xyzzy')
  await expect(page.locator('.search-results')).toContainText("No matches for 'xyzzy'")
})

test('finds what a teammate has just added', async ({ page }) => {
  const name = `Zephyr Rehab ${uid()}`
  await page.goto('/')
  await searchBox(page).fill('zephyr')
  await expect(page.locator('.search-results')).toContainText("No matches for 'zephyr'")
  await searchBox(page).fill('')

  await apiAs('sam').post('/organizations', { name })
  await searchBox(page).fill('ZEPHYR')
  await expect(results(page).getByRole('option')).toHaveText([new RegExp(`^${name}`)])
})
