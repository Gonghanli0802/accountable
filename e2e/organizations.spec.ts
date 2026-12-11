import { api, expect, firstColumn, seed, test, uid } from './fixtures'

test.beforeAll(() => seed())

test('add an organization, find it with the search box, and sort both ways', async ({ page }) => {
  const name = `Bayside Rehab ${uid()}`
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByLabel('Website').fill('bayside.example')
  await dialog.getByLabel('Industry').fill('Cardiac rehab')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Organization added')).toBeVisible()
  await expect(dialog).toBeHidden()
  const row = page.getByRole('row', { name: new RegExp(name) })
  await expect(row).toBeVisible()
  await expect(row.getByRole('link', { name: 'bayside.example' })).toHaveAttribute(
    'href',
    'https://bayside.example',
  )

  await page.getByLabel('Search organizations', { exact: true }).fill(name.toUpperCase().slice(-8))
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody tr')).toContainText(name)
  await page.getByLabel('Search organizations', { exact: true }).fill('zzz-nothing')
  await expect(page.getByText("No matches for 'zzz-nothing'")).toBeVisible()
  await page.getByLabel('Search organizations', { exact: true }).fill('')

  const names = (await api.get<{ name: string }[]>('/organizations')).map((o) => o.name)
  const sorted = [...names].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
  await expect.poll(() => firstColumn(page)).toEqual(sorted)
  await page.getByRole('button', { name: 'Name' }).click()
  await expect.poll(() => firstColumn(page)).toEqual([...sorted].reverse())
  await expect(page.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )

  await page.getByRole('button', { name: 'Open pipeline' }).click()
  const pipelines = await page.locator('tbody tr td:nth-child(6)').allInnerTexts()
  const values = pipelines.map((v) => Number(v.replace(/[^\d]/g, '')))
  expect(values).toEqual([...values].sort((a, b) => a - b))
  await page.getByRole('button', { name: 'Open pipeline' }).click()
  const descending = (await page.locator('tbody tr td:nth-child(6)').allInnerTexts()).map((v) =>
    Number(v.replace(/[^\d]/g, '')),
  )
  expect(descending).toEqual([...values].sort((a, b) => b - a))
})

test('edit an organization, refresh, and see the change', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Edit Steady Steps Falls Prevention' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Name')).toHaveValue('Steady Steps Falls Prevention')
  await dialog.getByLabel('Industry').fill('Falls prevention and balance')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Organization saved')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('row', { name: /Steady Steps/ })).toContainText(
    'Falls prevention and balance',
  )
})

test('a missing name shows its message under the field, and what was typed is kept', async ({
  page,
}) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Industry').fill('Pulmonary rehab')
  await dialog.getByLabel('Website').fill('not a site')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByLabel('Name', { exact: true })).toHaveAccessibleDescription(
    'Enter a name',
  )
  await expect(dialog.getByLabel(/^Website/)).toHaveAccessibleDescription(
    'Enter a valid web address',
  )
  await expect(dialog.getByLabel('Name')).toHaveAttribute('aria-invalid', 'true')
  await expect(dialog.getByLabel('Industry')).toHaveValue('Pulmonary rehab')
  await dialog.getByLabel('Name').fill('Fixed name ' + uid())
  await dialog.getByLabel('Website').fill('')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
})
