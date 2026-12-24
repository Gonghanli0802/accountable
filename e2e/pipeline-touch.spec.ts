import { api, expect, type Page, seed, test } from './fixtures'
import {
  atRest,
  centreOf,
  device,
  isPhone,
  PHONE,
  putFingerDown,
  SIZES,
  sizeName,
  swipe,
  TABLET,
  TABLET_ON_ITS_SIDE,
  touchScreen,
} from './touch'

type Deal = { id: number; name: string; stage: string; close_date: string }

const STAGES = [
  'Intro Call',
  'Follow-up Intro Call',
  'Demo',
  'Pilot Planning & Pricing',
  'Pilot & Results',
  'Procurement & Contracting',
  'Won',
  'Lost',
]

// Every test moves deals, so each starts from the sample data.
test.beforeEach(() => seed())

const board = (page: Page) => page.locator('.board-wrap')
const column = (page: Page, stage: string) => page.getByRole('region', { name: stage, exact: true })
const card = (page: Page, name: string) => page.getByTestId('deal-card').filter({ hasText: name })
const cardIn = (page: Page, stage: string, name: string) =>
  column(page, stage).getByTestId('deal-card').filter({ hasText: name })
const chip = (page: Page, stage: string) =>
  page
    .getByRole('group', { name: 'Stages' })
    .getByRole('button', { name: new RegExp(`^${stage}, `) })
const onScreen = (page: Page) =>
  page.getByRole('group', { name: 'Stages' }).locator('[aria-current]')
const moveButton = (page: Page, name: string) => page.getByRole('button', { name: `Move ${name}` })

async function openPipeline(page: Page) {
  await page.goto('/pipeline')
  await expect(page.getByTestId('deal-card')).toHaveCount(12)
}

async function moveTo(page: Page, name: string, stage: string) {
  await moveButton(page, name).tap()
  const list = page.getByRole('dialog', { name: `Move ${name}` })
  await list.getByRole('button', { name: stage, exact: true }).tap()
  await expect(list).toBeHidden()
}

/** Holds a card until it's picked up, and gives the finger that's holding it. */
async function pickUp(page: Page, name: string) {
  const finger = await putFingerDown(page, await centreOf(card(page, name)))
  await finger.hold()
  await expect(page.locator('.card.overlay')).toBeVisible()
  return finger
}

const dealNamed = async (name: string) =>
  (await api.get<Deal[]>('/deals')).find((deal) => deal.name === name)!

for (const { name, use } of [
  ...SIZES.map((size) => ({ name: sizeName(size), use: device(size) })),
  { name: 'a computer with a touch screen', use: touchScreen },
]) {
  test.describe(`at ${name}`, () => {
    test.use(use)

    test('a swipe that starts on a card scrolls, and moves nothing', async ({ page }) => {
      await openPipeline(page)
      const before = await api.get<Deal[]>('/deals')
      await swipe(page, card(page, 'Member wellness platform'), { x: -200 })
      await expect(page.locator('.card.overlay')).toHaveCount(0)
      expect((await atRest(board(page))).x).toBeGreaterThan(100)
      await expect(page).toHaveURL('/pipeline')
      expect(await api.get<Deal[]>('/deals')).toEqual(before)
    })

    test('a tap on a card opens the deal', async ({ page }) => {
      await openPipeline(page)
      await card(page, 'Member wellness platform').tap()
      await expect(page).toHaveURL(/\/deals\/\d+$/)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Member wellness platform')
    })

    test('holding a card and dropping it where it was moves nothing and opens nothing', async ({
      page,
    }) => {
      await openPipeline(page)
      const before = await api.get<Deal[]>('/deals')
      const finger = await pickUp(page, 'Member wellness platform')
      expect(await page.evaluate(() => getSelection()?.toString())).toBe('')
      await finger.lift()
      await expect(page.locator('.card.overlay')).toHaveCount(0)
      await expect(page).toHaveURL('/pipeline')
      expect(await api.get<Deal[]>('/deals')).toEqual(before)
    })
  })
}

for (const { name, use } of [
  { name: sizeName(TABLET), use: device(TABLET) },
  { name: sizeName(TABLET_ON_ITS_SIDE), use: device(TABLET_ON_ITS_SIDE) },
  { name: 'a computer with a touch screen', use: touchScreen },
]) {
  test.describe(`at ${name}`, () => {
    test.use(use)

    test('a held card drops in another stage, and is still there after a refresh', async ({
      page,
    }) => {
      await openPipeline(page)
      const finger = await pickUp(page, 'Member wellness platform')
      await finger.moveTo(await centreOf(column(page, 'Follow-up Intro Call')), { steps: 20 })
      await finger.lift()
      const moved = cardIn(page, 'Follow-up Intro Call', 'Member wellness platform')
      await expect(moved).toBeVisible()
      await expect(page.getByText('Moved to Follow-up Intro Call')).toBeVisible()
      await page.reload()
      await expect(moved).toBeVisible()
    })
  })
}

for (const size of SIZES) {
  test.describe(`at ${sizeName(size)}`, () => {
    test.use(device(size))
    const phone = isPhone(size)

    test('Move takes a deal to each of the other stages, to the top', async ({ page }) => {
      await openPipeline(page)
      const name = 'Pulmonary rehab rollout'
      // Around all eight from Demo, and back to it.
      for (const stage of [...STAGES.slice(3), ...STAGES.slice(0, 3)]) {
        const from = (await dealNamed(name)).stage
        if (phone) {
          await chip(page, STAGES[await indexOfStage(page, from)]).tap()
          await atRest(board(page))
        }
        await moveTo(page, name, stage)
        await expect(column(page, stage).getByTestId('deal-card').first()).toContainText(name)
        await expect(page.getByText(`Moved to ${stage}`, { exact: true }).first()).toBeVisible()
      }
      await page.reload()
      await expect(column(page, 'Demo').getByTestId('deal-card').first()).toContainText(name)
    })

    test('the list is headed, says where the deal is now, and stays inside the window', async ({
      page,
    }) => {
      await openPipeline(page)
      await moveButton(page, 'Member wellness platform').tap()
      const list = page.getByRole('dialog', { name: 'Move Member wellness platform' })
      await expect(list.getByText('Pick a stage. It goes to the top.')).toBeVisible()
      await expect(list.getByRole('button')).toHaveText(['Intro CallHere now', ...STAGES.slice(1)])
      await expect(list.getByRole('button', { name: /Here now/ })).toBeDisabled()
      const box = (await list.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(12)
      expect(box.x + box.width).toBeLessThanOrEqual(size.width - 12)
      expect(box.y).toBeGreaterThanOrEqual(12)
      expect(box.y + box.height).toBeLessThanOrEqual(size.height - 12)
      const button = (await moveButton(page, 'Member wellness platform').boundingBox())!
      // Beside the card on a tablet, and above or below its button on a phone.
      if (phone) {
        expect(box.y >= button.y + button.height || box.y + box.height <= button.y).toBe(true)
      } else {
        expect(box.x >= button.x + button.width || box.x + box.width <= button.x).toBe(true)
      }

      const before = await api.get<Deal[]>('/deals')
      await page.touchscreen.tap(6, size.height - 6)
      await expect(list).toBeHidden()
      await expect(page).toHaveURL('/pipeline')
      expect(await api.get<Deal[]>('/deals')).toEqual(before)
    })

    test('the exact total shows on a tap, and goes on a tap elsewhere', async ({ page }) => {
      await openPipeline(page)
      const total = column(page, 'Intro Call').getByTestId('column-value')
      await expect(total).toHaveText('$18k USD')
      await total.tap()
      await expect(page.getByRole('dialog')).toHaveText('$18,000 USD')
      await page.getByRole('heading', { level: 1 }).tap()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    })
  })
}

async function indexOfStage(page: Page, key: string) {
  const keys = await page
    .locator('[data-stage]')
    .evaluateAll((columns) => columns.map((el) => (el as HTMLElement).dataset.stage))
  return keys.indexOf(key)
}

test.describe('the stage rules, with the Move button', () => {
  test.use(device(PHONE))

  test('Won sets today’s close date, and Lost records where it was lost', async ({ page }) => {
    await openPipeline(page)
    await moveTo(page, 'Member wellness platform', 'Won')
    await expect(page.getByText('Moved to Won')).toBeVisible()
    await chip(page, 'Follow-up Intro Call').tap()
    await atRest(board(page))
    await moveTo(page, 'Class attendance tracking', 'Lost')
    await expect(page.getByText('Moved to Lost')).toBeVisible()

    const won = await dealNamed('Member wellness platform')
    const { today } = await api.get<{ today: string }>('/dashboard')
    expect(won).toMatchObject({ stage: 'won', close_date: today })
    await page.goto(`/deals/${(await dealNamed('Class attendance tracking')).id}`)
    await expect(page.getByText('Lost at Follow-up Intro Call')).toBeVisible()
  })

  test('a move the server refuses puts the card back and says so', async ({
    page,
    allowProblems,
  }) => {
    allowProblems(/500/)
    await page.route('**/api/deals/*/move', (route) => route.fulfill({ status: 500 }))
    await openPipeline(page)
    await moveTo(page, 'Member wellness platform', 'Demo')
    await expect(page.getByText(/^Couldn't move the deal/)).toBeVisible()
    await expect(cardIn(page, 'Intro Call', 'Member wellness platform')).toBeVisible()
    await expect(chip(page, 'Intro Call')).toHaveAccessibleName('Intro Call, 1 deal')
  })
})

test.describe('one stage at a time, on a phone', () => {
  test.use(device(PHONE))

  test('a swipe always stops on the next stage, however hard', async ({ page }) => {
    await openPipeline(page)
    await expect(onScreen(page)).toHaveAccessibleName(/^Intro Call/)
    for (const [index, distance] of [
      [1, -120],
      [2, -340],
      [1, 120],
    ]) {
      await swipe(page, column(page, STAGES[index]).locator('xpath=..').locator('xpath=..'), {
        x: distance,
      })
      expect((await atRest(board(page))).x).toBe(index * PHONE.width)
      await expect(onScreen(page)).toHaveAccessibleName(new RegExp(`^${STAGES[index]}, `))
    }
  })

  test('from far down a long stage, a swipe shows the short one beside it', async ({ page }) => {
    const { contact_id, organization_id } = (await api.get<Record<string, unknown>[]>('/deals'))[0]
    for (let i = 0; i < 8; i += 1)
      await api.post('/deals', {
        name: `Long stage ${i}`,
        organization_id,
        contact_id,
        stage: 'intro_call',
        value: 1000,
        probability: 5,
        close_date: '2027-06-30',
      })
    await page.goto('/pipeline')
    const last = column(page, 'Intro Call').getByTestId('deal-card').last()
    await last.scrollIntoViewIfNeeded()
    await swipe(page, last, { x: -200 })
    await atRest(board(page))
    await expect(card(page, 'Class attendance tracking')).toBeInViewport({ ratio: 1 })
  })

  test('each chip goes to its stage, in the middle of the screen', async ({ page }) => {
    await openPipeline(page)
    for (const stage of [...STAGES].reverse()) {
      await chip(page, stage).tap()
      await atRest(board(page))
      await expect(onScreen(page)).toHaveAccessibleName(new RegExp(`^${stage}, `))
      const box = (await column(page, stage).boundingBox())!
      expect(box.x).toBe(16)
      expect(box.width).toBe(PHONE.width - 32)
    }
  })

  test('Back returns to the stage you left, and a refresh starts at Intro Call', async ({
    page,
  }) => {
    await openPipeline(page)
    await chip(page, 'Won').tap()
    await atRest(board(page))
    await column(page, 'Won').getByTestId('deal-card').first().tap()
    await expect(page).toHaveURL(/\/deals\/\d+$/)
    await page.goBack()
    await expect(onScreen(page)).toHaveAccessibleName(/^Won, /)
    await expect(column(page, 'Won')).toBeInViewport({ ratio: 0.5 })

    await page.reload()
    await expect(onScreen(page)).toHaveAccessibleName(/^Intro Call, /)
    await expect(column(page, 'Intro Call')).toBeInViewport({ ratio: 0.9 })
  })

  test('the stage on screen stays after a Move', async ({ page }) => {
    await openPipeline(page)
    await moveTo(page, 'Member wellness platform', 'Demo')
    await expect(page.getByText('Moved to Demo')).toBeVisible()
    expect((await atRest(board(page))).x).toBe(0)
    await expect(onScreen(page)).toHaveAccessibleName('Intro Call, 0 deals')
  })

  for (const { name, stages } of [
    { name: 'the next stage', stages: 1 },
    { name: 'one further away', stages: 3 },
  ])
    test(`a held card is dragged to ${name}`, async ({ page }) => {
      await openPipeline(page)
      const finger = await pickUp(page, 'Member wellness platform')
      const at = await centreOf(card(page, 'Member wellness platform'))
      // Near the edge the board moves under the card, until the stage wanted is on screen.
      await finger.moveTo({ x: PHONE.width - 12, y: at.y })
      await expect
        .poll(() => board(page).evaluate((el) => el.scrollLeft), { intervals: [10] })
        .toBeGreaterThan(stages * PHONE.width - 120)
      await finger.moveTo({ x: PHONE.width / 2, y: at.y }, { steps: 4 })
      await finger.hold(200)
      await finger.lift()
      await expect(page.locator('.card.overlay')).toHaveCount(0)
      const { stage } = await dealNamed('Member wellness platform')
      expect(await indexOfStage(page, stage)).toBeGreaterThanOrEqual(stages)
      // It drops on a stage, never between two, with the card in it.
      const { x } = await atRest(board(page))
      expect(x % PHONE.width).toBe(0)
      await expect(cardIn(page, STAGES[x / PHONE.width], 'Member wellness platform')).toBeVisible()
      await page.reload()
      await expect(cardIn(page, STAGES[x / PHONE.width], 'Member wellness platform')).toHaveCount(1)
    })
})
