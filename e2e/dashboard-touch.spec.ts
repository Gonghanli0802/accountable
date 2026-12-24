import { api, clear, expect, type Page, seed, test, todayISO, uid } from './fixtures'
import { device, PHONE, SIZES, SMALL_PHONE, sizeName, smallTargets, TABLET } from './touch'

test.beforeEach(() => seed())

const part = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const monthLabels = (page: Page, chart: string) =>
  part(page, chart).locator('.recharts-xAxis-tick-labels text')
const PARTS = [
  'Figures',
  'Sales funnel',
  'Revenue won',
  'Deals won and lost',
  'Follow-ups',
  'Recent activity',
]

/** Which parts share a row, from the top: the parts whose tops are level. */
async function rows(page: Page) {
  const boxes = await Promise.all(
    PARTS.map(async (name) => ({ name, box: (await part(page, name).boundingBox())! })),
  )
  const tops = [...new Set(boxes.map(({ box }) => box.y))].sort((a, b) => a - b)
  return tops.map((top) =>
    boxes
      .filter(({ box }) => box.y === top)
      .sort((a, b) => a.box.x - b.box.x)
      .map(({ name }) => name),
  )
}

const ONE_COLUMN = PARTS.map((name) => [name])
const TABLET_ROWS = [
  ['Figures'],
  ['Sales funnel', 'Revenue won'],
  ['Deals won and lost'],
  ['Follow-ups'],
  ['Recent activity'],
]
const WIDE_ROWS = [...TABLET_ROWS.slice(0, 3), ['Follow-ups', 'Recent activity']]

test.describe('the order of the parts', () => {
  test.use(device(PHONE))

  test('changes at 744px and at 1100px', async ({ page }) => {
    await page.goto('/')
    for (const [width, expected] of [
      [375, ONE_COLUMN],
      [743, ONE_COLUMN],
      [744, TABLET_ROWS],
      [1099, TABLET_ROWS],
      [1100, WIDE_ROWS],
      [1279, WIDE_ROWS],
    ] as const) {
      await page.setViewportSize({ width, height: 900 })
      await expect.poll(() => rows(page), `at ${width}px`).toEqual(expected)
    }
  })
})

test.describe('the four figures', () => {
  test.use(device(TABLET))

  for (const amount of [1250000, 100000000])
    test(`$${amount.toLocaleString('en-US')} is on one line, inside its place`, async ({
      page,
    }) => {
      await page.route('**/api/dashboard', async (route) => {
        const response = await route.fetch()
        const dashboard = await response.json()
        Object.assign(dashboard.figures, {
          revenue_won_this_month: amount,
          open_pipeline: amount,
          expected_revenue: amount,
        })
        await route.fulfill({ response, json: dashboard })
      })
      await page.goto('/')
      for (const width of [375, 743, 744, 820, 1180]) {
        await page.setViewportSize({ width, height: 900 })
        await expect(page.locator('.fig .v')).toHaveCount(4)
        const problems = await page.locator('.fig').evaluateAll((figures) =>
          figures.flatMap((figure) => {
            const value = figure.querySelector('.v')!
            const text = document.createRange()
            text.selectNodeContents(value)
            const drawn = text.getBoundingClientRect()
            const place = figure.getBoundingClientRect()
            const label = figure.querySelector('.l')!.getBoundingClientRect()
            const lines = drawn.height / parseFloat(getComputedStyle(value).fontSize)
            const overLabel = drawn.top < label.bottom && drawn.left < label.right
            const fits = drawn.left >= place.left && drawn.right <= place.right
            return lines < 1.6 && fits && !overLabel ? [] : [value.textContent]
          }),
        )
        expect(problems, `at ${width}px`).toEqual([])
      }
    })
})

for (const size of SIZES) {
  test.describe(`at ${sizeName(size)}`, () => {
    test.use(device(size))

    test('a tap on a funnel bar shows its details, and a link to the pipeline', async ({
      page,
    }) => {
      await page.goto('/')
      const bar = page.getByTestId('funnel-bar').filter({ hasText: 'Pilot & Results' })
      await bar.tap()
      const details = page.getByRole('dialog', { name: 'Pilot & Results' })
      await expect(details).toContainText('still here')
      await expect(details).toContainText('moved on')
      await expect(page).toHaveURL('/')
      await page.getByRole('heading', { name: 'Sales funnel' }).tap()
      await expect(details).toBeHidden()

      await bar.tap()
      expect(await smallTargets(details)).toEqual([])
      await details.getByRole('link', { name: 'Open the pipeline' }).tap()
      await expect(page).toHaveURL('/pipeline')
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pipeline')
    })

    test('a tap on a chart shows that month’s figure, and a tap elsewhere hides it', async ({
      page,
    }) => {
      await page.goto('/')
      await expect(monthLabels(page, 'Deals won and lost')).toHaveCount(6)
      for (const { name, figure } of [
        { name: 'Revenue won', figure: /\$[\d,]+ USD/ },
        { name: 'Deals won and lost', figure: /\d+ won · \d+ lost/ },
      ]) {
        const chart = part(page, name)
        const tip = chart.locator('.chart-tip')
        for (const tick of await monthLabels(page, name).all()) {
          const month = await tick.textContent()
          await tick.scrollIntoViewIfNeeded()
          const box = (await tick.boundingBox())!
          await page.touchscreen.tap(box.x + box.width / 2, box.y - 60)
          await expect(tip).toContainText(new RegExp(`^${month}\\w* \\d{4}`))
          await expect(tip).toContainText(figure)
        }
        await expect(tip).toBeVisible()
        await chart.getByRole('heading').tap()
        await expect(tip).toBeHidden()
      }
    })

    test('a follow-up is marked done, and opens its record', async ({ page }) => {
      const contact = (await api.get<{ id: number; name: string }[]>('/contacts'))[0]
      const description = `Send the renewal quote ${uid()}`
      const activity = {
        type: 'note',
        description,
        contact_id: contact.id,
        occurred_at: `${todayISO()}T09:00:00`,
        follow_up_date: todayISO(),
      }
      await api.post('/activities', activity)
      await page.goto('/')
      const followUp = page.getByTestId('follow-up').filter({ hasText: description })
      expect(await smallTargets(part(page, 'Follow-ups'))).toEqual([])
      await followUp.getByRole('link', { name: contact.name }).tap()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(contact.name)
      await page.goBack()

      await followUp.getByRole('checkbox').tap()
      await expect(followUp).toHaveCount(0)
      await page.reload()
      await expect(page.getByTestId('follow-up').first()).toBeVisible()
      await expect(followUp).toHaveCount(0)
    })

    test('every funnel label fits inside its bar, with no data too', async ({ page }) => {
      for (const prepare of [seed, clear]) {
        prepare()
        await page.goto('/')
        await expect(page.getByTestId('funnel-bar')).toHaveCount(7)
        const cut = await page.getByTestId('funnel-bar').evaluateAll((bars) =>
          bars.flatMap((bar) => {
            const { left, right } = bar.getBoundingClientRect()
            return [...bar.querySelectorAll('span')]
              .filter((label) => {
                const box = label.getBoundingClientRect()
                const inside = box.left >= left + 8 && box.right <= right - 8
                return !inside || label.scrollWidth > label.clientWidth
              })
              .map((label) => label.textContent)
          }),
        )
        expect(cut).toEqual([])
      }
    })
  })
}

test.describe('the charts at the narrowest width', () => {
  test.use(device(SMALL_PHONE))

  test('keep all six months, with labels that don’t overlap', async ({ page }) => {
    await page.goto('/')
    for (const name of ['Revenue won', 'Deals won and lost']) {
      const labels = monthLabels(page, name)
      await expect(labels).toHaveCount(6)
      const boxes = await labels.evaluateAll((ticks) =>
        ticks
          .map((tick) => tick.getBoundingClientRect())
          .map(({ left, right }) => ({ left, right })),
      )
      for (let i = 1; i < boxes.length; i += 1)
        expect(boxes[i].left).toBeGreaterThan(boxes[i - 1].right + 4)
    }
  })
})
