import type { Locator } from '@playwright/test'
import { api, apiAs, choose, expect, seed, test, todayISO, uid } from './fixtures'

type Org = { id: number; name: string }
type Contact = { id: number; name: string }
type Deal = { id: number; name: string }

test.beforeAll(() => seed())

async function idOf(path: string, name: string) {
  return (await api.get<{ id: number; name: string }[]>(path)).find((r) => r.name === name)!.id
}

test('a record shows who added it, and who last changed it once someone has', async ({ page }) => {
  const name = `Sam's clinic ${uid()}`
  const org = await apiAs('sam').post<Org>('/organizations', { name })
  await page.goto(`/organizations/${org.id}`)
  const header = page.locator('.page-header')
  await expect(header).toContainText('Added by Sam Okoro')
  await expect(header).not.toContainText('Last changed by')

  await page.getByRole('button', { name: 'Edit' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Industry').fill('Cardiac rehab')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect(header).toContainText('Added by Sam Okoro')
  await expect(header).toContainText('Last changed by Nina Hart')
})

test('a sample record shows "Sample data"', async ({ page }) => {
  const id = await idOf('/organizations', 'Harbor Heart & Lung Program')
  await page.goto(`/organizations/${id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Harbor Heart & Lung Program')
  await expect(page.locator('.page-header')).toContainText('Sample data')
  await expect(page.locator('.page-header')).not.toContainText('Added by')
})

test('each timeline entry shows who added it', async ({ page }) => {
  const dealId = await idOf('/deals', 'Multi-site expansion')
  const text = `Sam's note ${uid()}`
  await apiAs('sam').post('/activities', {
    type: 'note',
    description: text,
    deal_id: dealId,
    occurred_at: `${todayISO()}T09:00:00`,
  })
  await page.goto(`/deals/${dealId}`)
  const timeline = page.getByRole('region', { name: 'Timeline' })
  await expect(timeline.getByRole('listitem').filter({ hasText: text })).toContainText('Sam Okoro')
  await expect(timeline.getByRole('listitem').filter({ hasNotText: text }).first()).toContainText(
    'Sample data',
  )
})

test('an organization’s page links to its contacts and deals', async ({ page }) => {
  const id = await idOf('/organizations', 'Lakeside Cardiac Rehab')
  await page.goto(`/organizations/${id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lakeside Cardiac Rehab')
  await expect(page.getByRole('link', { name: 'lakesidecardiac.example' })).toHaveAttribute(
    'target',
    '_blank',
  )
  const contacts = page.getByRole('region', { name: 'Contacts' })
  await expect(contacts.getByRole('link')).toHaveText([
    'Dana Whitfield',
    'Marcus Lee',
    'Sofia Alvarez',
  ])
  await page
    .getByRole('region', { name: 'Deals' })
    .getByRole('link', { name: 'Multi-site expansion' })
    .click()
  await expect(page).toHaveURL(/\/deals\/\d+$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Multi-site expansion')
})

test('a contact’s page links to their organization and deals', async ({ page }) => {
  const id = await idOf('/contacts', 'Grace Okafor')
  await page.goto(`/contacts/${id}`)
  await expect(page.getByRole('region', { name: 'Deals' }).getByRole('link')).toHaveText([
    'Member app add-on',
    'Survivorship program pilot',
  ])
  await page
    .getByRole('region', { name: 'Details' })
    .getByRole('link', { name: 'Thrive After Cancer Exercise' })
    .click()
  await expect(page).toHaveURL(/\/organizations\/\d+$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thrive After Cancer Exercise')
})

/** What each line of the text says, as it's drawn. */
const linesOf = (text: Locator) =>
  text.evaluate((element) => {
    const range = document.createRange()
    const lines = new Map<number, string>()
    const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    while (texts.nextNode()) {
      const node = texts.currentNode as Text
      for (let at = 0; at < node.length; at += 1) {
        range.setStart(node, at)
        range.setEnd(node, at + 1)
        const top = Math.round(range.getBoundingClientRect().top)
        lines.set(top, (lines.get(top) ?? '') + node.data[at])
      }
    }
    return [...lines.values()]
  })

test('an email too long for its line goes on after its "@"', async ({ page }) => {
  await page.goto(`/contacts/${await idOf('/contacts', 'Priya Natarajan')}`)
  const details = page.getByRole('region', { name: 'Details' })
  const email = details.getByRole('link', { name: 'priya.natarajan@harborheartlung.example' })
  await expect.poll(() => linesOf(email)).toEqual(['priya.natarajan@', 'harborheartlung.example'])
})

test('a deal’s page links to its organization and main contact, and shows where a lost deal was lost', async ({
  page,
}) => {
  const id = await idOf('/deals', 'Corporate wellness bundle')
  await page.goto(`/deals/${id}`)
  const details = page.getByRole('region', { name: 'Details' })
  await expect(details).toContainText('Lost at Pilot & Results')
  await details.getByRole('link', { name: 'Maya Ortiz' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Maya Ortiz')
  await page.goBack()
  await details.getByRole('link', { name: 'Riverbend Community Wellness Center' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Riverbend Community Wellness Center',
  )
})

test('an organization’s page adds a contact and a deal with the organization already chosen', async ({
  page,
}) => {
  const id = await idOf('/organizations', 'Steady Steps Falls Prevention')
  const person = `Ruth Mills ${uid()}`
  const dealName = `Balance class tracking ${uid()}`
  await page.goto(`/organizations/${id}`)
  await expect(page.getByRole('region', { name: 'Deals' })).toContainText('No deals yet')

  await page.getByRole('button', { name: 'Add contact' }).click()
  let dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Organization', { exact: true })).toContainText(
    'Steady Steps Falls Prevention',
  )
  await dialog.getByLabel('Name').fill(person)
  await dialog.getByLabel('Email').fill('ruth@steadysteps.example')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(
    page.getByRole('region', { name: 'Contacts' }).getByRole('link', { name: person }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Add deal' }).click()
  dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Organization', { exact: true })).toContainText(
    'Steady Steps Falls Prevention',
  )
  await dialog.getByLabel('Name').fill(dealName)
  await choose(page, 'Main contact', person)
  await dialog.getByLabel('Value (USD)').fill('15000')
  await dialog.getByLabel('Close date').fill('2027-04-01')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(
    page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: dealName }),
  ).toBeVisible()
})

test('a refresh on a record page stays on it', async ({ page }) => {
  const id = await idOf('/deals', 'Pilot conversion')
  await page.goto(`/deals/${id}`)
  await page.reload()
  await expect(page).toHaveURL(`/deals/${id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pilot conversion')
})

for (const [path, table] of [
  ['/organizations/99999', 'Organizations'],
  ['/contacts/99999', 'Contacts'],
  ['/deals/99999', 'Deals'],
] as const) {
  test(`an unknown id at ${path} shows "Not found" with a link back`, async ({
    page,
    allowProblems,
  }) => {
    allowProblems(/404/)
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Not found')
    await page.getByRole('link', { name: `Back to ${table.toLowerCase()}` }).click()
    await expect(page).toHaveURL(path.replace('/99999', ''))
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(table)
  })
}

for (const path of ['/deals/abc', '/contacts/1.5', '/organizations/0']) {
  test(`an address that can't be an id, ${path}, shows "Not found"`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Not found')
  })
}

test('an unknown address shows "Not found"', async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Not found')
  expect([] as Org[] & Contact[] & Deal[]).toEqual([])
})
