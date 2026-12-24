import { api, expect, type Page, seed, test, uid } from './fixtures'
import { device, PHONE, sizeName, TABLET } from './touch'

test.beforeAll(() => seed())

const dialog = (page: Page) => page.getByRole('dialog')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, label: string) => dialog(page).getByLabel(label, { exact: true })

async function pick(page: Page, label: string, option: string) {
  await field(page, label).tap()
  await page.getByRole('option', { name: option, exact: true }).tap()
}

async function save(page: Page, message: string) {
  await dialog(page).getByRole('button', { name: 'Save' }).tap()
  await expect(page.getByText(message, { exact: true })).toBeVisible()
  await expect(dialog(page)).toBeHidden()
}

/** Edits the record from its own page, then deletes it from there. */
async function editAndDelete(page: Page, kind: string, name: string, change: () => Promise<void>) {
  await page.getByRole('link', { name, exact: true }).tap()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
  await button(page, 'Edit').tap()
  await change()
  await save(page, `${kind} saved`)
  await button(page, 'Delete').tap()
  await dialog(page)
    .getByRole('button', { name: `Delete ${kind.toLowerCase()}` })
    .tap()
  await expect(page.getByText(`${kind} deleted`, { exact: true })).toBeVisible()
  await expect(page.getByRole('searchbox')).toBeVisible()
  await expect(page.getByRole('link', { name, exact: true })).toHaveCount(0)
}

for (const size of [PHONE, TABLET]) {
  test.describe(`at ${sizeName(size)}`, () => {
    test.use(device(size))

    test('an organization is added, edited and deleted', async ({ page }) => {
      const name = `Riverside Rehab ${uid()}`
      await page.goto('/organizations')
      await button(page, 'Add organization').tap()
      // A required field first: the message is under its field.
      await dialog(page).getByRole('button', { name: 'Save' }).tap()
      await expect(field(page, 'Name')).toHaveAccessibleDescription('Enter a name')
      await field(page, 'Name').fill(name)
      await save(page, 'Organization added')
      await editAndDelete(page, 'Organization', name, async () => {
        await dialog(page).getByLabel('Industry').fill('Falls prevention')
      })
    })

    test('a contact is added, edited and deleted', async ({ page }) => {
      const name = `Robin Vale ${uid()}`
      await page.goto('/contacts')
      await button(page, 'Add contact').tap()
      await field(page, 'Name').fill(name)
      await pick(page, 'Organization', 'Harbor Heart & Lung Program')
      await field(page, 'Email').fill('robin@example.com')
      await save(page, 'Contact added')
      await editAndDelete(page, 'Contact', name, () => pick(page, 'Status', 'Qualified'))
    })

    test('a deal is added, edited and deleted', async ({ page }) => {
      const name = `Balance classes ${uid()}`
      await page.goto('/deals')
      await button(page, 'Add deal').tap()
      await field(page, 'Name').fill(name)
      await pick(page, 'Organization', 'Harbor Heart & Lung Program')
      await pick(page, 'Main contact', 'Rachel Kim')
      await field(page, 'Close date').fill('2027-05-14')
      await field(page, 'Value (USD)').fill('27500')
      await save(page, 'Deal added')
      await editAndDelete(page, 'Deal', name, () => pick(page, 'Stage', 'Demo'))
    })

    test('an activity is added, edited, marked done and deleted', async ({ page }) => {
      const text = `Rang about the pilot ${uid()}`
      const [deal] = await api.get<{ id: number }[]>('/deals')
      await page.goto(`/deals/${deal.id}`)
      await button(page, 'Log activity').tap()
      await pick(page, 'Type', 'Call')
      await field(page, 'Description').fill(text)
      await dialog(page).getByLabel('Follow-up date').fill('2027-01-15')
      await save(page, 'Activity logged')

      const entry = page.getByTestId('timeline-entry').filter({ hasText: text })
      await entry.getByRole('checkbox', { name: 'Mark follow-up done' }).tap()
      await expect(entry.getByRole('checkbox', { name: 'Mark follow-up not done' })).toBeChecked()

      await entry.getByRole('button', { name: 'Edit activity' }).tap()
      await field(page, 'Description').fill(`${text}, twice`)
      await save(page, 'Activity saved')
      await expect(entry).toContainText('twice')

      await entry.getByRole('button', { name: 'Delete activity' }).tap()
      await dialog(page).getByRole('button', { name: 'Delete activity' }).tap()
      await expect(entry).toHaveCount(0)
    })

    test('the title and Save stay in view with half the room, and so does the field in use', async ({
      page,
    }) => {
      await page.goto('/deals')
      await button(page, 'Add deal').tap()
      // As much as an iPhone's keyboard leaves. Chrome can't open a real one in a test.
      await page.setViewportSize({ width: size.width, height: 420 })
      for (const label of ['Name', 'Close date', 'Probability of close (%)', 'Name']) {
        await field(page, label).focus()
        await expect(field(page, label)).toBeFocused()
        const inView = await field(page, label).evaluate((input) => {
          const box = input.getBoundingClientRect()
          return [box.top + 1, box.bottom - 1].every((y) =>
            input.contains(document.elementFromPoint(box.left + box.width / 2, y)),
          )
        })
        expect(inView, `${label}, clear of the title and the buttons`).toBe(true)
        for (const part of [
          page.getByRole('heading', { name: 'Add deal' }),
          dialog(page).getByRole('button', { name: 'Close' }),
          dialog(page).getByRole('button', { name: 'Cancel' }),
          dialog(page).getByRole('button', { name: 'Save' }),
        ])
          await expect(part).toBeInViewport({ ratio: 1 })
      }
    })
  })
}

test.describe('on a phone', () => {
  test.use(device(PHONE))

  test('a record page is one column, with its buttons under the title', async ({ page }) => {
    const organizations = await api.get<{ id: number; name: string }[]>('/organizations')
    const { id } = organizations.find((o) => o.name === 'Lakeside Cardiac Rehab')!
    await page.goto(`/organizations/${id}`)
    const top = async (locator: ReturnType<Page['locator']>) => (await locator.boundingBox())!.y
    const parts = [
      page.getByRole('heading', { level: 1 }),
      button(page, 'Edit'),
      page.getByRole('region', { name: 'Details' }),
      page.getByRole('region', { name: 'Contacts' }),
      page.getByRole('region', { name: 'Deals' }),
    ]
    await expect(parts[4]).toBeVisible()
    const tops = await Promise.all(parts.map(top))
    expect(tops).toEqual([...tops].sort((a, b) => a - b))
    // Side by side, sharing the width.
    const edit = (await button(page, 'Edit').boundingBox())!
    const remove = (await button(page, 'Delete').boundingBox())!
    expect(edit.y).toBe(remove.y)
    expect(remove.x + remove.width).toBeCloseTo(PHONE.width - 16, 0)
  })

  test('a message runs across the bottom, under an open dialog', async ({
    page,
    allowProblems,
  }) => {
    allowProblems(/500/)
    await page.route('**/api/activities/*', (route) => route.fulfill({ status: 500 }))
    await page.goto('/')
    await page.getByRole('checkbox').first().tap()
    const message = page.locator('[data-sonner-toast]').first()
    await expect(message).toBeVisible()
    const box = (await message.boundingBox())!
    expect(box.x).toBeCloseTo(16, 0)
    expect(box.width).toBeCloseTo(PHONE.width - 32, 0)

    await button(page, 'Add deal').tap()
    await expect(dialog(page)).toBeVisible()
    const onTop = await message.evaluate((el) => {
      const { left, top, width, height } = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(left + width / 2, top + height / 2))
    })
    expect(onTop).toBe(false)
  })
})
