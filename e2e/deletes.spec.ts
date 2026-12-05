import { api, expect, seed, test } from './fixtures'

type Preview = {
  name: string
  deletes: { deals: number; activities: number }
  keeps: { contacts: number; deals: number }
}
type Org = {
  id: number
  name: string
  contacts: { id: number; name: string }[]
  deals: { id: number; name: string }[]
}
type Contact = {
  id: number
  name: string
  organization_id: number | null
  deals: { id: number; name: string }[]
}
type Deal = { id: number; name: string; contact_id: number | null }
type Activity = { id: number; deal_id: number | null; contact_id: number | null }

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

test.beforeEach(() => seed())

async function findByName<T extends { id: number; name: string }>(
  path: string,
  name: string,
): Promise<T> {
  const list = await api.get<T[]>(path)
  return list.find((r) => r.name === name)!
}

test('deleting an organization deletes its deals and their activities, and keeps its contacts', async ({
  page,
}) => {
  const org = await api.get<Org>(
    `/organizations/${(await findByName<Org>('/organizations', 'Lakeside Cardiac Rehab')).id}`,
  )
  const preview = await api.get<Preview>(`/organizations/${org.id}/delete-preview`)
  expect(preview.deletes.deals).toBe(2)
  expect(preview.keeps.contacts).toBe(3)

  await page.goto(`/organizations/${org.id}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText(
    `Delete Lakeside Cardiac Rehab? This also deletes 2 deals and ${plural(preview.deletes.activities, 'activity', 'activities')}. 3 contacts will be kept, with no organization.`,
  )
  await dialog.getByRole('button', { name: 'Delete organization' }).click()
  await expect(page.getByText('Organization deleted')).toBeVisible()
  await expect(page).toHaveURL('/organizations')
  await expect(page.getByRole('row', { name: /Lakeside Cardiac Rehab/ })).toHaveCount(0)

  // The deals and their activities are gone; the contacts stay, with no organization.
  const deals = await api.get<Deal[]>('/deals')
  for (const d of org.deals) expect(deals.find((x) => x.id === d.id)).toBeUndefined()
  for (const c of org.contacts) {
    const kept = await api.get<Contact>(`/contacts/${c.id}`)
    expect(kept.organization_id).toBeNull()
  }
  const activities = await api.get<Activity[]>('/activities')
  expect(activities.some((a) => org.deals.some((d) => d.id === a.deal_id))).toBe(false)

  await page.goto('/contacts')
  const dana = page.getByRole('row', { name: /Dana Whitfield/ })
  await expect(dana).toContainText('No organization')
  await expect(dana.locator('.unlinked')).toHaveCSS('font-style', 'italic')

  // The form asks for an organization at the next edit.
  await page.getByRole('button', { name: 'Edit Dana Whitfield' }).click()
  const form = page.getByRole('dialog')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form.getByLabel('Organization', { exact: true })).toHaveAccessibleDescription(
    'Choose an organization',
  )
  await page.keyboard.press('Escape')
  await page.goto(`/contacts/${org.contacts[0].id}`)
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('No organization')
})

test('deleting a contact deletes their own activities and keeps their deals with no main contact', async ({
  page,
}) => {
  const contact = await api.get<Contact>(
    `/contacts/${(await findByName<Contact>('/contacts', 'Dana Whitfield')).id}`,
  )
  const preview = await api.get<Preview>(`/contacts/${contact.id}/delete-preview`)
  expect(preview.keeps.deals).toBe(1)
  const before = await api.get<Activity[]>('/activities')
  const own = before.filter((a) => a.contact_id === contact.id && a.deal_id === null)
  const onDeals = before.filter((a) => a.contact_id === contact.id && a.deal_id !== null)

  await page.goto(`/contacts/${contact.id}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const expected =
    own.length > 0
      ? `Delete Dana Whitfield? This also deletes ${plural(own.length, 'activity', 'activities')}. 1 deal will be kept, with no main contact.`
      : 'Delete Dana Whitfield? 1 deal will be kept, with no main contact.'
  await expect(dialog).toContainText(expected)
  await dialog.getByRole('button', { name: 'Delete contact' }).click()
  await expect(page.getByText('Contact deleted')).toBeVisible()
  await expect(page).toHaveURL('/contacts')

  const [dealRef] = contact.deals
  const deal = await api.get<Deal>(`/deals/${dealRef.id}`)
  expect(deal.contact_id).toBeNull()
  const after = await api.get<Activity[]>(`/activities?deal_id=${deal.id}`)
  for (const a of onDeals.filter((x) => x.deal_id === deal.id)) {
    expect(after.find((x) => x.id === a.id)?.contact_id).toBeNull()
  }

  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('No contact')
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const form = page.getByRole('dialog')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form.getByLabel('Main contact')).toHaveAccessibleDescription('Choose a main contact')
  await page.keyboard.press('Escape')
  await page.goto('/deals')
  await expect(page.getByRole('row', { name: /Multi-site expansion/ })).toContainText('No contact')
})

test('deleting a deal deletes every activity on it, stage changes included', async ({ page }) => {
  const deal = await findByName<Deal>('/deals', 'Multi-site expansion')
  const activities = await api.get<Activity[]>(`/activities?deal_id=${deal.id}`)
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Delete Multi-site expansion' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText(
    `Delete Multi-site expansion? This also deletes ${plural(activities.length, 'activity', 'activities')}.`,
  )
  await dialog.getByRole('button', { name: 'Delete deal' }).click()
  await expect(page.getByText('Deal deleted')).toBeVisible()
  await expect(page.getByRole('row', { name: /Multi-site expansion/ })).toHaveCount(0)
  expect(await api.get<Activity[]>(`/activities?deal_id=${deal.id}`)).toEqual([])
  const all = await api.get<Activity[]>('/activities')
  expect(all.some((a) => activities.some((x) => x.id === a.id))).toBe(false)
})

test('Back to a deal deleted from its own page shows "Not found", not the deleted deal', async ({
  page,
  allowProblems,
}) => {
  allowProblems(/404/)
  await page.goto('/deals')
  await page.getByRole('link', { name: 'Multi-site expansion' }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Multi-site expansion')
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete deal' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deals')
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Not found')
})

test('Cancel deletes nothing', async ({ page }) => {
  const before = await api.get<Org[]>('/organizations')
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Delete Harbor Heart & Lung Program' }).click()
  await expect(page.getByRole('dialog')).toContainText('Delete Harbor Heart & Lung Program?')
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('button', { name: 'Delete Harbor Heart & Lung Program' }).click()
  await page.keyboard.press('Escape')
  expect(await api.get<Org[]>('/organizations')).toEqual(before)
  await expect(page.getByRole('row', { name: /Harbor Heart/ })).toBeVisible()
})
