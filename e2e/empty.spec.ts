import {
  api,
  choose,
  clear,
  expect,
  initialsButton,
  MODES,
  searchBox,
  seed,
  signedOut,
  signInScreen,
  startIn,
  test,
  todayISO,
} from './fixtures'

test.beforeAll(() => clear())
test.afterAll(() => seed())

for (const mode of MODES) {
  test(`after clear, every screen loads with its empty state, in ${mode} mode`, async ({
    page,
  }) => {
    await startIn(page, mode)
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', mode)
    await expect(page.locator('.welcome')).toBeVisible()
    await expect(page.locator('.welcome')).toHaveCSS('font-style', 'italic')
    await expect(searchBox(page)).toBeVisible()
    await expect(initialsButton(page)).toBeVisible()
    for (const id of ['revenue-won', 'open-pipeline', 'expected-revenue']) {
      await expect(page.getByTestId(`figure-${id}`).locator('.v')).toHaveText('$0')
    }
    await expect(page.getByTestId('figure-overdue').locator('.v')).toHaveText('0')
    await expect(page.getByRole('region', { name: 'Revenue won' })).toContainText(
      'No deals won in the last six months',
    )
    await expect(
      page.getByRole('region', { name: 'Revenue won' }).locator('.recharts-surface'),
    ).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'Deals won and lost' }).locator('.recharts-surface'),
    ).toBeVisible()
    await expect(page.getByRole('region', { name: 'Follow-ups' })).toContainText(
      'No follow-ups due',
    )
    await expect(page.getByRole('region', { name: 'Recent activity' })).toContainText(
      'No activity yet',
    )
    await expect(page.getByTestId('funnel-bar')).toHaveCount(7)

    for (const [path, message, button] of [
      ['/organizations', 'No organizations yet', 'Add organization'],
      ['/contacts', 'No contacts yet', 'Add contact'],
      ['/deals', 'No deals yet', 'Add deal'],
    ]) {
      await page.goto(path)
      await expect(searchBox(page)).toBeVisible()
      await expect(initialsButton(page)).toBeVisible()
      await expect(page.locator('.table-empty')).toContainText(message)
      await expect(page.locator('.table-empty').getByRole('button', { name: button })).toBeVisible()
    }

    await page.goto('/pipeline')
    await expect(page.locator('.col-empty')).toHaveCount(8)
    await expect(page.locator('.col-empty').first()).toHaveText('No deals')
    await expect(page.getByTestId('open-pipeline')).toHaveText('$0 USD')
    await expect(page.getByTestId('expected-revenue')).toHaveText('$0 USD')
  })
}

test.describe('signed out', () => {
  test.use({ storageState: signedOut })

  for (const mode of MODES) {
    test(`the sign-in screen loads after clear, in ${mode} mode`, async ({ page }) => {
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

test('an organization, a contact, a deal and an activity can be added from empty, and the dashboard shows them', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add organization' }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill('First Light Cardiac Rehab')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  await page.goto('/organizations')
  await page.getByRole('link', { name: 'First Light Cardiac Rehab' }).click()
  await expect(page.getByRole('region', { name: 'Contacts' })).toContainText('No contacts yet')
  await expect(page.getByRole('region', { name: 'Deals' })).toContainText('No deals yet')
  await page.getByRole('button', { name: 'Add contact' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill('Nora Ellis')
  await dialog.getByLabel('Email').fill('nora@firstlight.example')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  await page.getByRole('button', { name: 'Add deal' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill('Starter license')
  await choose(page, 'Main contact', 'Nora Ellis')
  await dialog.getByLabel('Value (USD)').fill('20000')
  await dialog.getByLabel('Close date').fill('2027-03-01')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  await page
    .getByRole('region', { name: 'Deals' })
    .getByRole('link', { name: 'Starter license' })
    .click()
  await expect(page.getByRole('region', { name: 'Timeline' })).toContainText('No activity yet')
  await page.getByRole('button', { name: 'Log activity' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Description').fill('Intro call booked')
  await dialog.getByLabel(/^Follow-up date/).fill(todayISO())
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await expect(page.locator('.welcome')).toHaveCount(0)
  await expect(page.getByTestId('figure-open-pipeline').locator('.v')).toHaveText('$20,000')
  await expect(page.getByTestId('figure-expected-revenue').locator('.v')).toHaveText('$1,000')
  await expect(page.getByRole('group', { name: 'Today' })).toContainText('Intro call booked')
  await expect(page.getByTestId('recent-entry').first()).toContainText('Intro call booked')
  await expect(page.getByTestId('funnel-bar').first()).toContainText('1 · $20k')
})

test('seed brings the sample data back', async ({ page }) => {
  seed()
  expect((await api.get<unknown[]>('/organizations')).length).toBe(6)
  await page.goto('/organizations')
  await expect(page.locator('tbody tr')).toHaveCount(6)
})
