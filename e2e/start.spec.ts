import {
  api,
  expect,
  initialsButton,
  MODES,
  searchBox,
  seed,
  signedOut,
  signInScreen,
  startIn,
  test,
} from './fixtures'

test.beforeAll(() => seed())

const SECTIONS = [
  { label: 'Dashboard', path: '/', heading: /^Good (morning|afternoon|evening)$/ },
  { label: 'Organizations', path: '/organizations', heading: 'Organizations' },
  { label: 'Contacts', path: '/contacts', heading: 'Contacts' },
  { label: 'Deals', path: '/deals', heading: 'Deals' },
  { label: 'Pipeline', path: '/pipeline', heading: 'Pipeline' },
]

test('/ shows the dashboard with the sample data', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(SECTIONS[0].heading)
  await expect(page.getByTestId('funnel-bar').first()).toContainText('12')
  await expect(page.getByTestId('recent-entry')).toHaveCount(10)
})

for (const mode of MODES) {
  test(`every rail link opens its section, with the sample data, in ${mode} mode`, async ({
    page,
  }) => {
    await startIn(page, mode)
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', mode)
    const rail = page.getByRole('navigation', { name: 'Sections' })
    for (const section of SECTIONS) {
      await rail.getByRole('link', { name: section.label, exact: true }).click()
      await expect(page).toHaveURL(section.path)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(section.heading)
      await expect(searchBox(page)).toBeVisible()
      await expect(initialsButton(page)).toHaveText('NH')
      await expect(rail.getByRole('link', { name: section.label, exact: true })).toHaveClass(
        /active/,
      )
    }
    await rail.getByRole('link', { name: 'Organizations', exact: true }).click()
    await expect(page.locator('tbody tr')).toHaveCount(6)
    await rail.getByRole('link', { name: 'Contacts', exact: true }).click()
    await expect(page.locator('tbody tr')).toHaveCount(15)
    await rail.getByRole('link', { name: 'Deals', exact: true }).click()
    await expect(page.locator('tbody tr')).toHaveCount(12)
    await rail.getByRole('link', { name: 'Pipeline', exact: true }).click()
    await expect(page.getByTestId('deal-card')).toHaveCount(12)
  })
}

test.describe('signed out', () => {
  test.use({ storageState: signedOut })

  for (const mode of MODES) {
    test(`the sign-in screen loads with the sample data, in ${mode} mode`, async ({ page }) => {
      await startIn(page, mode)
      await page.goto('/')
      await expect(page.locator('html')).toHaveAttribute('data-theme', mode)
      await expect(signInScreen(page)).toBeVisible()
      await expect(
        page.getByText('Every customer, deal and follow-up, in one place.'),
      ).toBeVisible()
      await expect(page.getByLabel('Email')).toBeFocused()
    })
  }
})

test('a refresh on a record page stays on it, and its section stays lit', async ({ page }) => {
  const org = (await api.get<{ id: number; name: string }[]>('/organizations')).find(
    (o) => o.name === 'Harbor Heart & Lung Program',
  )!
  await page.goto(`/organizations/${org.id}`)
  await page.reload()
  await expect(page).toHaveURL(`/organizations/${org.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(org.name)
  await expect(
    page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Organizations' }),
  ).toHaveClass(/active/)
})

test.describe('at 1024px wide', () => {
  test.use({ viewport: { width: 1024, height: 768 } })

  test('no screen scrolls sideways; only the pipeline board does', async ({ page }) => {
    const deal = (await api.get<{ id: number }[]>('/deals'))[0]
    const searchIcon = page.getByRole('button', {
      name: 'Search organizations, contacts and deals',
    })
    for (const path of [
      '/',
      '/organizations',
      '/contacts',
      '/deals',
      '/pipeline',
      `/deals/${deal.id}`,
      '/deals/abc',
      '/nowhere',
    ]) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(searchIcon, path).toBeVisible()
      await expect(initialsButton(page), path).toBeVisible()
      await expect(page.getByText('Loading…')).toHaveCount(0)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(overflow, path).toBeLessThanOrEqual(0)
    }
  })
})
