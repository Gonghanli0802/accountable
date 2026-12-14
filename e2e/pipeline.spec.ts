import { api, dragCard, expect, seed, test, todayISO, uid, usd, type Page } from './fixtures'

type Deal = {
  id: number
  name: string
  stage: string
  value: number
  probability: number
  position: number
  close_date: string
  contact_id: number
}
type Contact = { id: number; status: string }

const OPEN = [
  'intro_call',
  'follow_up_intro_call',
  'demo',
  'pilot_planning_pricing',
  'pilot_results',
  'procurement_contracting',
]

test.beforeEach(() => seed())

const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const card = (page: Page, name: string) => page.getByTestId('deal-card').filter({ hasText: name })
const cardNames = (page: Page, columnName: string) =>
  column(page, columnName)
    .getByTestId('deal-card')
    .locator('.card-name')
    .evaluateAll((els) => els.map((e) => e.firstChild?.textContent ?? ''))

async function dealNamed(name: string) {
  return (await api.get<Deal[]>('/deals')).find((d) => d.name === name)!
}

async function addDealIn(
  page: Page,
  columnName: string,
  name: string,
  contact: { org: string; person: string },
) {
  await column(page, columnName).getByRole('button', { name: 'Add deal' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByLabel('Organization', { exact: true }).click()
  await page.getByRole('option', { name: contact.org, exact: true }).click()
  await dialog.getByLabel('Main contact').click()
  await page.getByRole('option', { name: contact.person, exact: true }).click()
  await dialog.getByLabel('Value (USD)').fill('10000')
  if (!(await dialog.getByLabel('Close date').inputValue()))
    await dialog.getByLabel('Close date').fill('2027-06-30')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
}

test('the board shows eight columns that scroll sideways, while the page doesn’t', async ({
  page,
}) => {
  await page.goto('/pipeline')
  await expect(page.locator('section.col')).toHaveCount(8)
  const widths = await page
    .locator('section.col')
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width))
  expect(widths.every((w) => w === 280)).toBe(true)
  const pageScroll = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(pageScroll).toBeLessThanOrEqual(0)
  const board = await page.locator('.board-wrap').evaluate((el) => el.scrollWidth > el.clientWidth)
  expect(board).toBe(true)

  const deals = await api.get<Deal[]>('/deals')
  const open = deals.filter((d) => OPEN.includes(d.stage))
  await expect(page.getByTestId('open-pipeline')).toHaveText(
    usd(open.reduce((t, d) => t + d.value, 0)),
  )
  await expect(page.getByTestId('expected-revenue')).toHaveText(
    usd(open.reduce((t, d) => t + (d.value * d.probability) / 100, 0)),
  )
  await expect(card(page, 'Survivorship program pilot')).toContainText('(set by hand)')
})

test('dragging a card to another column updates its stage and probability, in the Deals table too', async ({
  page,
}) => {
  await page.goto('/pipeline')
  await dragCard(page, card(page, 'Member wellness platform'), column(page, 'Demo'))
  await expect(
    column(page, 'Demo').getByTestId('deal-card').filter({ hasText: 'Member wellness platform' }),
  ).toBeVisible()
  await expect(page.getByText('Moved to Demo')).toBeVisible()
  await expect(card(page, 'Member wellness platform')).toContainText('20%')
  const deal = await dealNamed('Member wellness platform')
  expect([deal.stage, deal.probability]).toEqual(['demo', 20])
  await page.getByRole('link', { name: 'Deals', exact: true }).click()
  const row = page.getByRole('row', { name: /Member wellness platform/ })
  await expect(row).toContainText('Demo')
  await expect(row).toContainText('20%')
})

test.describe('on a wide screen, with every column in view', () => {
  test.use({ viewport: { width: 2560, height: 1000 } })

  test('dragging to Won sets the close date to today and makes the main contact a customer', async ({
    page,
  }) => {
    const before = await dealNamed('Class attendance tracking')
    expect((await api.get<Contact>(`/contacts/${before.contact_id}`)).status).not.toBe('customer')
    await page.goto('/pipeline')
    await dragCard(page, card(page, 'Class attendance tracking'), column(page, 'Won'), 'top')
    await expect(
      column(page, 'Won').getByTestId('deal-card').filter({ hasText: 'Class attendance tracking' }),
    ).toBeVisible()
    await expect(page.getByText('Moved to Won')).toBeVisible()
    await expect
      .poll(async () => (await dealNamed('Class attendance tracking')).close_date)
      .toBe(todayISO())
    expect((await api.get<Contact>(`/contacts/${before.contact_id}`)).status).toBe('customer')
  })

  test('dragging to Lost shows "Lost at …" on the deal’s page', async ({ page }) => {
    await page.goto('/pipeline')
    await dragCard(page, card(page, 'Survivorship program pilot'), column(page, 'Lost'))
    await expect(
      column(page, 'Lost')
        .getByTestId('deal-card')
        .filter({ hasText: 'Survivorship program pilot' }),
    ).toBeVisible()
    await expect(page.getByText('Moved to Lost')).toBeVisible()
    await card(page, 'Survivorship program pilot').click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Survivorship program pilot')
    await expect(page.getByRole('region', { name: 'Details' })).toContainText(
      'Lost at Pilot Planning & Pricing',
    )
  })

  test('cards dropped higher in their own column, and in the middle of another, are still there after a refresh', async ({
    page,
  }) => {
    await page.goto('/pipeline')
    // cardNames reads the column as it is, so wait for the board's deals first.
    await expect(column(page, 'Won').getByTestId('deal-card')).toHaveCount(4)
    const won = await cardNames(page, 'Won')
    const last = won[3]
    // Higher in its own column: the bottom Won card onto the top one.
    await dragCard(page, card(page, last), card(page, won[0]), 'top')
    await expect.poll(() => cardNames(page, 'Won')).toEqual([last, won[0], won[1], won[2]])
    await expect(page.getByText('Deal moved')).toBeVisible()

    // The middle of another column: a Lost card onto the second Won card.
    const lost = await cardNames(page, 'Lost')
    const nowWon = await cardNames(page, 'Won')
    await dragCard(page, card(page, lost[0]), card(page, nowWon[1]), 'top')
    await expect
      .poll(() => cardNames(page, 'Won'))
      .toEqual([nowWon[0], lost[0], ...nowWon.slice(1)])
    await expect(page.getByText('Moved to Won')).toBeVisible()

    await page.reload()
    await expect
      .poll(() => cardNames(page, 'Won'))
      .toEqual([nowWon[0], lost[0], ...nowWon.slice(1)])
    await expect.poll(() => cardNames(page, 'Lost')).toEqual(lost.slice(1))
  })
})

test('the board’s and the column’s totals change before the move’s reply arrives', async ({
  page,
}) => {
  let release: () => void = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/deals/*/move', async (route) => {
    await held
    await route.continue()
  })
  const deals = await api.get<Deal[]>('/deals')
  const moving = deals.find((d) => d.name === 'Member wellness platform')!
  const open = deals.filter((d) => OPEN.includes(d.stage))
  const expectedBefore = open.reduce((t, d) => t + (d.value * d.probability) / 100, 0)
  const expectedAfter = expectedBefore - (moving.value * 5) / 100 + (moving.value * 60) / 100

  await page.goto('/pipeline')
  await expect(page.getByTestId('expected-revenue')).toHaveText(usd(expectedBefore))
  await dragCard(page, card(page, 'Member wellness platform'), column(page, 'Pilot & Results'))
  // The reply is still held back, yet the totals have changed.
  await expect(page.getByTestId('expected-revenue')).toHaveText(usd(expectedAfter))
  await expect(column(page, 'Pilot & Results').getByTestId('column-count')).toHaveText('2 · 60%')
  await expect(column(page, 'Intro Call').getByTestId('column-count')).toHaveText('0 · 5%')
  await expect(column(page, 'Intro Call')).toContainText('No deals')
  expect((await dealNamed('Member wellness platform')).stage).toBe('intro_call')
  release()
  await expect(page.getByText('Moved to Pilot & Results')).toBeVisible()
  await expect
    .poll(async () => (await dealNamed('Member wellness platform')).stage)
    .toBe('pilot_results')
})

test('a move the server refuses puts the card back and shows an error', async ({
  page,
  allowProblems,
}) => {
  allowProblems(/409/)
  await page.route('**/api/deals/*/move', (route) =>
    route.fulfill({
      status: 409,
      contentType: 'application/json',
      body: JSON.stringify({ detail: 'This deal can’t move right now.' }),
    }),
  )
  await page.goto('/pipeline')
  await dragCard(page, card(page, 'Member wellness platform'), column(page, 'Demo'))
  await expect(page.getByText('This deal can’t move right now.')).toBeVisible()
  await expect(
    column(page, 'Intro Call')
      .getByTestId('deal-card')
      .filter({ hasText: 'Member wellness platform' }),
  ).toBeVisible()
  await expect(column(page, 'Demo').getByTestId('deal-card')).toHaveCount(1)
  expect((await dealNamed('Member wellness platform')).stage).toBe('intro_call')
})

test('a deal added in a column starts at that stage, at the top', async ({ page }) => {
  const name = `Remote monitoring pilot ${uid()}`
  await page.goto('/pipeline')
  await addDealIn(page, 'Demo', name, { org: 'Northgate Pulmonary Rehab', person: 'Aisha Rahman' })
  await expect(page.getByText('Deal added')).toBeVisible()
  await expect.poll(() => cardNames(page, 'Demo')).toEqual([name, 'Pulmonary rehab rollout'])
  const deal = await dealNamed(name)
  expect([deal.stage, deal.probability, deal.position]).toEqual(['demo', 20, 0])
})

test('late deals show "Late"', async ({ page }) => {
  const today = todayISO()
  const late = (await api.get<Deal[]>('/deals')).filter(
    (d) => OPEN.includes(d.stage) && d.close_date < today,
  )
  await page.goto('/pipeline')
  await expect(page.getByTestId('deal-card').filter({ hasText: 'Late' })).toHaveCount(late.length)
  for (const d of late) await expect(card(page, d.name).locator('.late-badge')).toHaveText('Late')
})

test('a keyboard drag works', async ({ page }) => {
  await page.goto('/pipeline')
  const target = card(page, 'Member wellness platform')
  await target.focus()
  await page.keyboard.press('Space')
  await expect(page.locator('.card.dragging')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(column(page, 'Follow-up Intro Call').locator('.card.dragging')).toBeVisible()
  await page.keyboard.press('Space')
  await expect(
    column(page, 'Follow-up Intro Call')
      .getByTestId('deal-card')
      .filter({ hasText: 'Member wellness platform' }),
  ).toBeVisible()
  await expect(page.getByText('Moved to Follow-up Intro Call')).toBeVisible()
  await expect
    .poll(async () => (await dealNamed('Member wellness platform')).stage)
    .toBe('follow_up_intro_call')

  // Escape cancels a lift.
  await card(page, 'Member wellness platform').focus()
  await page.keyboard.press('Space')
  await expect(page.locator('.card.dragging')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(column(page, 'Demo').locator('.card.dragging')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.card.dragging')).toHaveCount(0)
  await expect(
    column(page, 'Follow-up Intro Call')
      .getByTestId('deal-card')
      .filter({ hasText: 'Member wellness platform' }),
  ).toBeVisible()

  // Enter opens the deal.
  await card(page, 'Member wellness platform').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Member wellness platform')
})
