import { api, choose, expect, firstColumn, seed, test, uid } from './fixtures'

type Contact = {
  name: string
  status: string
  organization_name: string | null
  email: string
  job_title: string | null
  phone: string | null
}

test.beforeAll(() => seed())

test('add a contact, find them with the search box, and sort both ways', async ({ page }) => {
  const name = `Zoe Quinn ${uid()}`
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Add contact' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill(name)
  await choose(page, 'Organization', 'Northgate Pulmonary Rehab')
  await dialog.getByLabel('Email').fill('zoe@northgate.example')
  await dialog.getByLabel('Job title').fill('Clinical manager')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Contact added')).toBeVisible()
  const row = page.getByRole('row', { name: new RegExp(name) })
  await expect(row).toContainText('Northgate Pulmonary Rehab')
  await expect(row).toContainText('Lead')

  await page.getByLabel('Search contacts').fill('zoe@northgate')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.getByLabel('Search contacts').fill('')

  const names = (await api.get<Contact[]>('/contacts')).map((c) => c.name)
  const sorted = [...names].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
  await expect.poll(() => firstColumn(page)).toEqual(sorted)
  await page.getByRole('button', { name: 'Name' }).click()
  await expect.poll(() => firstColumn(page)).toEqual([...sorted].reverse())
})

test('edit a contact, refresh, and see the change', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Edit Helen Park' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Job title').fill('Program manager')
  await choose(page, 'Status', 'Qualified')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Contact saved')).toBeVisible()
  await page.reload()
  const row = page.getByRole('row', { name: /Helen Park/ })
  await expect(row).toContainText('Program manager')
  await expect(row).toContainText('Qualified')
})

test('missing fields show their messages, and what was typed is kept', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Add contact' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Phone').fill('555-0100')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByLabel('Name', { exact: true })).toHaveAccessibleDescription(
    'Enter a name',
  )
  await expect(dialog.getByLabel('Email', { exact: true })).toHaveAccessibleDescription(
    'Enter an email address',
  )
  await expect(dialog.getByLabel('Organization', { exact: true })).toHaveAccessibleDescription(
    'Choose an organization',
  )
  await expect(dialog.getByLabel('Phone')).toHaveValue('555-0100')
  await dialog.getByLabel('Email').fill('not-an-email')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByLabel('Email', { exact: true })).toHaveAccessibleDescription(
    'Enter a valid email address',
  )
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
})

test('the status filter shows the right rows and counts, together with the search', async ({
  page,
}) => {
  const contacts = await api.get<Contact[]>('/contacts')
  const count = (list: Contact[], status?: string) =>
    list.filter((c) => !status || c.status === status).length
  await page.goto('/contacts')
  const filter = page.getByRole('group', { name: 'Status' })
  await expect(filter.getByRole('button', { name: /All/ })).toContainText(String(contacts.length))
  for (const [label, status] of [
    ['Lead', 'lead'],
    ['Qualified', 'qualified'],
    ['Customer', 'customer'],
  ]) {
    await expect(filter.getByRole('button', { name: new RegExp(label) })).toContainText(
      String(count(contacts, status)),
    )
  }
  await filter.getByRole('button', { name: /Customer/ }).click()
  await expect(page.locator('tbody tr')).toHaveCount(count(contacts, 'customer'))
  await expect(page.locator('tbody tr').filter({ hasNotText: 'Customer' })).toHaveCount(0)

  // Search and filter together: the counts follow the search.
  const term = 'lakeside'
  const found = contacts.filter((c) =>
    [c.name, c.organization_name, c.job_title, c.email, c.phone]
      .join(' ')
      .toLowerCase()
      .includes(term),
  )
  await page.getByLabel('Search contacts').fill(term)
  await expect(page.locator('tbody tr')).toHaveCount(count(found, 'customer'))
  await expect(filter.getByRole('button', { name: /All/ })).toContainText(String(found.length))
  await expect(filter.getByRole('button', { name: /Customer/ })).toContainText(
    String(count(found, 'customer')),
  )
  await filter.getByRole('button', { name: /All/ }).click()
  await expect(page.locator('tbody tr')).toHaveCount(found.length)
})
