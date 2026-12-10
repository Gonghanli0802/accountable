import { api, expect, seed, test, todayISO, uid, type Page } from './fixtures'

type Deal = {
  id: number
  name: string
  stage: string
  value: number
  probability: number
  close_date: string
}
type Activity = {
  id: number
  description: string
  follow_up_date: string | null
  done: boolean
  contact_id: number | null
}

const OPEN = [
  'intro_call',
  'follow_up_intro_call',
  'demo',
  'pilot_planning_pricing',
  'pilot_results',
  'procurement_contracting',
]
const bare = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`

test.beforeEach(() => seed())

async function expectedFigures() {
  const deals = await api.get<Deal[]>('/deals')
  const activities = await api.get<Activity[]>('/activities')
  const today = todayISO()
  const month = today.slice(0, 7)
  const open = deals.filter((d) => OPEN.includes(d.stage))
  return {
    revenueWon: deals
      .filter((d) => d.stage === 'won' && d.close_date.startsWith(month))
      .reduce((t, d) => t + d.value, 0),
    openPipeline: open.reduce((t, d) => t + d.value, 0),
    expected: Math.round(open.reduce((t, d) => t + d.value * d.probability, 0) / 100),
    openCount: open.length,
    overdue: activities.filter(
      (a) => !a.done && a.follow_up_date !== null && a.follow_up_date < today,
    ).length,
  }
}

const figure = (page: Page, id: string) => page.getByTestId(`figure-${id}`).locator('.v')

test('the four figures match totals worked out from the data', async ({ page }) => {
  const want = await expectedFigures()
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /^Good (morning|afternoon|evening)$/,
  )
  await expect(figure(page, 'revenue-won')).toHaveText(bare(want.revenueWon))
  await expect(figure(page, 'open-pipeline')).toHaveText(bare(want.openPipeline))
  await expect(figure(page, 'expected-revenue')).toHaveText(bare(want.expected))
  await expect(figure(page, 'overdue')).toHaveText(String(want.overdue))
  await expect(page.getByTestId('figure-open-pipeline')).toContainText(
    `${want.openCount} open deals`,
  )
  await expect(page.getByTestId('figure-overdue')).toHaveClass(/alert/)
  await expect(page.getByTestId('figure-revenue-won')).toContainText('USD')
})

test('moving a deal to Won raises revenue won this month by its value', async ({ page }) => {
  const before = await expectedFigures()
  const deal = (await api.get<Deal[]>('/deals')).find((d) => d.name === 'Multi-site expansion')!
  await page.goto('/')
  await expect(figure(page, 'revenue-won')).toHaveText(bare(before.revenueWon))
  await api.post(`/deals/${deal.id}/move`, { stage: 'won', index: 0 })
  await page.getByRole('link', { name: 'Deals', exact: true }).click()
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await expect(figure(page, 'revenue-won')).toHaveText(bare(before.revenueWon + deal.value))
  await expect(figure(page, 'open-pipeline')).toHaveText(bare(before.openPipeline - deal.value))
})

test('a new follow-up due tomorrow appears under "Coming up", and marking one done removes it', async ({
  page,
}) => {
  const text = `Send the onboarding checklist ${uid()}`
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const pad = (n: number) => String(n).padStart(2, '0')
  const due = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`
  const contact = (await api.get<{ id: number; name: string }[]>('/contacts')).find(
    (c) => c.name === 'Sofia Alvarez',
  )!

  await page.goto(`/contacts/${contact.id}`)
  await page.getByRole('button', { name: 'Log activity' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Description').fill(text)
  await dialog.getByLabel(/^Follow-up date/).fill(due)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  const comingUp = page.getByRole('group', { name: 'Coming up' })
  const card = comingUp.getByTestId('follow-up').filter({ hasText: text })
  await expect(card).toBeVisible()
  await expect(card.getByRole('link', { name: 'Sofia Alvarez' })).toBeVisible()

  await card.getByRole('checkbox').click()
  await expect(page.getByText('Follow-up marked done')).toBeVisible()
  await expect(page.getByTestId('follow-up').filter({ hasText: text })).toHaveCount(0)

  await page.goto(`/contacts/${contact.id}`)
  const entry = page.getByTestId('timeline-entry').filter({ hasText: text })
  await expect(entry.getByRole('checkbox', { name: 'Mark follow-up not done' })).toBeChecked()
  await expect(entry).toContainText('Done')
})

test('the funnel and both charts are there, and hovering a chart shows a figure in USD', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByTestId('funnel-bar')).toHaveCount(7)
  await expect(page.getByTestId('funnel-bar').first()).toContainText('Intro Call')
  await expect(page.getByTestId('funnel-chip').filter({ hasText: 'biggest drop' })).toHaveCount(1)
  const revenue = page.getByRole('region', { name: 'Revenue won' })
  const wonLost = page.getByRole('region', { name: 'Deals won and lost' })
  await expect(revenue.locator('.recharts-surface')).toBeVisible()
  await expect(wonLost.locator('.recharts-surface')).toBeVisible()
  await expect(revenue).toContainText('Revenue (USD)')
  await expect(wonLost.locator('.legend')).toContainText('Won')

  const box = (await revenue.locator('.chart-box').boundingBox())!
  await page.mouse.move(box.x + box.width * 0.95, box.y + box.height / 2)
  await expect(revenue.locator('.chart-tip')).toContainText(/\$[\d,]+ USD/)

  const bars = (await wonLost.locator('.chart-box').boundingBox())!
  await page.mouse.move(bars.x + bars.width * 0.5, bars.y + bars.height / 2)
  await expect(wonLost.locator('.chart-tip')).toContainText(/won · \d+ lost/)

  await page.getByTestId('funnel-bar').nth(4).hover()
  await expect(page.getByRole('tooltip')).toContainText('still here')
})

test('clicking the funnel opens the Pipeline', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('funnel-bar').nth(2).click()
  await expect(page).toHaveURL('/pipeline')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pipeline')
})

test('recent activity shows the newest entry first', async ({ page }) => {
  const text = `Quick call about invoices ${uid()}`
  const contact = (await api.get<{ id: number; name: string }[]>('/contacts')).find(
    (c) => c.name === 'Owen Fletcher',
  )!
  await page.goto(`/contacts/${contact.id}`)
  await page.getByRole('button', { name: 'Log activity' }).click()
  await page.getByRole('dialog').getByLabel('Description').fill(text)
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  const first = page.getByTestId('recent-entry').first()
  await expect(first).toContainText(text)
  await expect(first).toContainText(/Just now|minute/)
  // Who added each: Nina logged this one, and nobody added the sample data.
  await expect(first).toContainText('Nina Hart')
  await expect(page.getByTestId('recent-entry').nth(1)).toContainText('Sample data')
  await expect(page.getByTestId('recent-entry')).toHaveCount(10)
})
