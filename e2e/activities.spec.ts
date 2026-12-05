import { api, choose, expect, seed, test, uid } from './fixtures'

type Deal = { id: number; name: string; contact_id: number; contact_name: string; stage: string }
type Contact = { id: number; name: string }

test.beforeAll(() => seed())

async function contactId(name: string) {
  return (await api.get<Contact[]>('/contacts')).find((c) => c.name === name)!.id
}
async function deal(name: string) {
  return (await api.get<Deal[]>('/deals')).find((d) => d.name === name)!
}

test('an activity logged on a contact appears at the top of their timeline', async ({ page }) => {
  const text = `Called about the spring schedule ${uid()}`
  await page.goto(`/contacts/${await contactId('Aisha Rahman')}`)
  await page.getByRole('button', { name: 'Log activity' }).click()
  const dialog = page.getByRole('dialog')
  await choose(page, 'Type', 'Call')
  await dialog.getByLabel('Description').fill(text)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Activity logged')).toBeVisible()
  await expect(page.getByTestId('timeline-entry').first()).toContainText(text)
  await expect(page.getByTestId('timeline-entry').first()).toContainText('Call')
})

test('an activity logged on a deal appears in the deal’s timeline and its main contact’s', async ({
  page,
}) => {
  const text = `Sent the updated quote ${uid()}`
  const d = await deal('Survivorship program pilot')
  await page.goto(`/deals/${d.id}`)
  await page.getByRole('button', { name: 'Log activity' }).click()
  const dialog = page.getByRole('dialog')
  await choose(page, 'Type', 'Email')
  await dialog.getByLabel('Description').fill(text)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByTestId('timeline-entry').first()).toContainText(text)

  await page
    .getByRole('region', { name: 'Details' })
    .getByRole('link', { name: d.contact_name })
    .click()
  const entry = page.getByTestId('timeline-entry').filter({ hasText: text })
  await expect(entry).toBeVisible()
  await expect(page.getByTestId('timeline-entry').first()).toContainText(text)
  await expect(entry.getByRole('link', { name: 'Survivorship program pilot' })).toBeVisible()
})

test('a pipeline move adds "Moved from … to …" to both timelines; it can be edited but not deleted', async ({
  page,
}) => {
  const d = await deal('Class attendance tracking')
  await api.post(`/deals/${d.id}/move`, { stage: 'demo', index: 0 })
  await page.goto(`/deals/${d.id}`)
  const entry = page.getByTestId('timeline-entry').first()
  await expect(entry).toContainText('Moved from Follow-up Intro Call to Demo')
  await expect(entry.getByRole('button', { name: 'Delete activity' })).toHaveCount(0)

  await entry.getByRole('button', { name: 'Edit activity' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Type')).toBeDisabled()
  await expect(dialog.getByLabel('Type')).toContainText('Stage change')
  await dialog
    .getByLabel('Description')
    .fill('Moved from Follow-up Intro Call to Demo after a good call')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Activity saved')).toBeVisible()
  await expect(entry).toContainText('after a good call')
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Demo')

  await page.goto(`/contacts/${d.contact_id}`)
  await expect(page.getByTestId('timeline-entry').first()).toContainText('after a good call')
})

test('an activity can be edited and deleted', async ({ page }) => {
  const text = `Note to edit ${uid()}`
  await page.goto(`/contacts/${await contactId('Luis Moreno')}`)
  await page.getByRole('button', { name: 'Log activity' }).click()
  await page.getByRole('dialog').getByLabel('Description').fill(text)
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  const entry = page.getByTestId('timeline-entry').filter({ hasText: text })
  await expect(entry).toBeVisible()

  await entry.getByRole('button', { name: 'Edit activity' }).click()
  const dialog = page.getByRole('dialog')
  await choose(page, 'Type', 'Email')
  await dialog.getByLabel('Description').fill(`${text} (edited)`)
  await dialog.getByRole('button', { name: 'Save' }).click()
  const edited = page.getByTestId('timeline-entry').filter({ hasText: `${text} (edited)` })
  await expect(edited).toContainText('Email')

  await edited.getByRole('button', { name: 'Delete activity' }).click()
  await expect(page.getByRole('dialog')).toContainText(`Delete the activity "${text} (edited)"?`)
  await page.getByRole('dialog').getByRole('button', { name: 'Delete activity' }).click()
  await expect(page.getByText('Activity deleted')).toBeVisible()
  await expect(page.getByTestId('timeline-entry').filter({ hasText: text })).toHaveCount(0)
})

test('a follow-up marked done in a timeline leaves the dashboard, and can be marked not done again', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('group', { name: 'Overdue' })).toContainText(
    'Check whether the board approved',
  )
  await page.goto(`/contacts/${await contactId('Helen Park')}`)
  const entry = page
    .getByTestId('timeline-entry')
    .filter({ hasText: 'Check whether the board approved' })
  await expect(entry).toContainText('Overdue')
  await entry.getByRole('checkbox', { name: 'Mark follow-up done' }).click()
  await expect(page.getByText('Follow-up marked done')).toBeVisible()
  await expect(entry.getByRole('checkbox', { name: 'Mark follow-up not done' })).toBeChecked()
  await expect(entry).not.toContainText('Overdue')
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Overdue' })).toBeVisible()
  await expect(
    page.getByTestId('follow-up').filter({ hasText: 'Check whether the board approved' }),
  ).toHaveCount(0)
  await page.goBack()
  await entry.getByRole('checkbox', { name: 'Mark follow-up not done' }).click()
  await expect(entry.getByRole('checkbox', { name: 'Mark follow-up done' })).not.toBeChecked()
})
