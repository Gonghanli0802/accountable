import { api, choose, expect, firstColumn, seed, test, todayISO, uid } from './fixtures'

type Deal = {
  id: number
  name: string
  stage: string
  value: number
  close_date: string
  organization_id: number
}

const OPEN = [
  'intro_call',
  'follow_up_intro_call',
  'demo',
  'pilot_planning_pricing',
  'pilot_results',
  'procurement_contracting',
]
const ORDER = [...OPEN, 'won', 'lost']

test.beforeAll(() => seed())

test('add a deal, find it with the search box, and sort both ways', async ({ page }) => {
  const name = `Telehealth add-on ${uid()}`
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill(name)
  await choose(page, 'Organization', 'Harbor Heart & Lung Program')
  await choose(page, 'Main contact', 'Rachel Kim')
  await dialog.getByLabel('Value (USD)').fill('27500')
  await dialog.getByLabel('Close date').fill('2027-05-14')
  await expect(dialog.getByLabel('Probability of close (%)')).toHaveValue('5')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Deal added')).toBeVisible()
  const row = page.getByRole('row', { name: new RegExp(name) })
  await expect(row).toContainText('$27,500 USD')
  await expect(row).toContainText('Intro Call')
  await expect(row).toContainText('$1,375 USD')
  await expect(row).toContainText('14 May 2027')

  await page.getByLabel('Search deals').fill('rachel')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.getByLabel('Search deals').fill('')

  await page.getByRole('button', { name: 'Value' }).click()
  const values = (await page.locator('tbody tr td:nth-child(5)').allInnerTexts()).map((v) =>
    Number(v.replace(/[^\d]/g, '')),
  )
  expect(values).toEqual([...values].sort((a, b) => a - b))
  await page.getByRole('button', { name: 'Value' }).click()
  const down = (await page.locator('tbody tr td:nth-child(5)').allInnerTexts()).map((v) =>
    Number(v.replace(/[^\d]/g, '')),
  )
  expect(down).toEqual([...values].sort((a, b) => b - a))
})

test('the default sort is close date, soonest first', async ({ page }) => {
  const deals = await api.get<Deal[]>('/deals')
  const expected = [...deals]
    .sort((a, b) => a.close_date.localeCompare(b.close_date) || a.id - b.id)
    .map((d) => d.name)
  await page.goto('/deals')
  await expect.poll(() => firstColumn(page)).toEqual(expected)
})

test('edit a deal, refresh, and see the change', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Edit Member wellness platform' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Value (USD)').fill('21000')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Deal saved')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('row', { name: /Member wellness platform/ })).toContainText(
    '$21,000 USD',
  )
})

test('missing fields show their messages, and what was typed is kept', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Value (USD)').fill('12.5')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByLabel('Name', { exact: true })).toHaveAccessibleDescription(
    'Enter a name',
  )
  await expect(dialog.getByLabel('Organization', { exact: true })).toHaveAccessibleDescription(
    'Choose an organization',
  )
  await expect(dialog.getByLabel('Main contact', { exact: true })).toHaveAccessibleDescription(
    'Choose a main contact',
  )
  await expect(dialog.getByLabel('Close date', { exact: true })).toHaveAccessibleDescription(
    'Choose a close date',
  )
  await expect(dialog.getByLabel('Value (USD)', { exact: true })).toHaveAccessibleDescription(
    'Enter a whole number of dollars',
  )
  await expect(dialog.getByLabel('Value (USD)')).toHaveValue('12.5')
  await dialog.getByLabel('Value (USD)').fill('')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByLabel('Value (USD)', { exact: true })).toHaveAccessibleDescription(
    'Enter a value',
  )
  await dialog.getByLabel('Value (USD)').fill('200000000')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByLabel('Value (USD)', { exact: true })).toHaveAccessibleDescription(
    'Enter a value from $0 to $100,000,000 USD',
  )
})

test('sorting by stage follows the pipeline order, and late deals show "Late"', async ({
  page,
}) => {
  const deals = await api.get<Deal[]>('/deals')
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Stage' }).click()
  const stages = await page.locator('tbody tr td:nth-child(4)').allInnerTexts()
  const names = [
    'Intro Call',
    'Follow-up Intro Call',
    'Demo',
    'Pilot Planning & Pricing',
    'Pilot & Results',
    'Procurement & Contracting',
    'Won',
    'Lost',
  ]
  const indexes = stages.map((s) => names.indexOf(s.trim()))
  expect(indexes).toEqual([...indexes].sort((a, b) => a - b))
  expect(indexes.every((i) => i >= 0)).toBe(true)
  await page.getByRole('button', { name: 'Stage' }).click()
  const reversed = (await page.locator('tbody tr td:nth-child(4)').allInnerTexts()).map((s) =>
    names.indexOf(s.trim()),
  )
  expect(reversed).toEqual([...indexes].sort((a, b) => b - a))

  const today = todayISO()
  const late = deals.filter((d) => OPEN.includes(d.stage) && d.close_date < today)
  expect(late.length).toBeGreaterThan(0)
  await expect(page.locator('tbody tr').filter({ hasText: 'Late' })).toHaveCount(late.length)
  for (const deal of late) {
    await expect(page.getByRole('row', { name: new RegExp(deal.name) })).toContainText('Late')
  }
  expect(ORDER).toHaveLength(8)
})

test('the deal form only offers the chosen organization’s contacts', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Main contact')).toBeDisabled()
  await choose(page, 'Organization', 'Thrive After Cancer Exercise')
  await dialog.getByLabel('Main contact').click()
  await expect(page.getByRole('option')).toHaveText(['Grace Okafor', 'Jonah Pierce'])
  await page.getByRole('option', { name: 'Jonah Pierce' }).click()
  // Choosing another organization clears a contact who doesn't belong to it.
  await choose(page, 'Organization', 'Lakeside Cardiac Rehab')
  await expect(dialog.getByLabel('Main contact')).toContainText('Choose a contact')
  await dialog.getByLabel('Main contact').click()
  await expect(page.getByRole('option')).toHaveText([
    'Dana Whitfield',
    'Marcus Lee',
    'Sofia Alvarez',
  ])
  await page.keyboard.press('Escape')
})

test('changing the stage in the form fills in its probability, and Won fills in today', async ({
  page,
}) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Edit Class attendance tracking' }).click()
  const dialog = page.getByRole('dialog')
  const probability = dialog.getByLabel('Probability of close (%)')
  const closeDate = dialog.getByLabel('Close date')
  const [savedProbability, savedCloseDate] = [
    await probability.inputValue(),
    await closeDate.inputValue(),
  ]
  await choose(page, 'Stage', 'Won')
  await expect(probability).toHaveValue('100')
  await expect(closeDate).toHaveValue(todayISO())
  await choose(page, 'Stage', 'Pilot & Results')
  await expect(probability).toHaveValue('60')
  // Choosing the deal's own stage again puts back what it had.
  await choose(page, 'Stage', 'Follow-up Intro Call')
  await expect(probability).toHaveValue(savedProbability)
  await expect(closeDate).toHaveValue(savedCloseDate)
  await dialog.getByRole('button', { name: 'Cancel' }).click()
})
