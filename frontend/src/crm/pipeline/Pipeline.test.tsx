import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COULDNT_LOAD } from '../../lib/api'
import { mockApi, reply } from '../../test/api'
import { makeDeal } from '../../test/deals'
import { setWindowWidth } from '../../test/layout'
import { renderWithProviders } from '../../test/render'
import { STAGE_KEYS } from '../stages'
import type { StageKey } from '../types'
import { Pipeline } from './Pipeline'

const PAST = '2020-01-15'

const rollout = makeDeal({
  id: 1,
  name: 'Harbor rollout',
  stage: 'intro_call',
  value: 48_000,
  probability: 5,
  position: 0,
})
const lakeside = makeDeal({
  id: 2,
  name: 'Lakeside pilot',
  stage: 'intro_call',
  value: 12_000,
  probability: 30,
  close_date: PAST,
  position: 1,
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
})
const northwind = makeDeal({
  id: 3,
  name: 'Northwind demo',
  stage: 'demo',
  value: 100_000,
  probability: 20,
})
const signed = makeDeal({
  id: 4,
  name: 'Signed contract',
  stage: 'won',
  value: 1_200_000,
  probability: 100,
  close_date: PAST,
})
const dropped = makeDeal({
  id: 5,
  name: 'Dropped deal',
  stage: 'lost',
  value: 5_000,
  probability: 0,
  close_date: PAST,
  lost_at_stage: 'demo',
})

const DEALS = [rollout, lakeside, northwind, signed, dropped]

// jsdom lays nothing out, so every rect is zeros. dnd-kit's keyboard sensor finds the next column
// from positions, so give the board a layout: columns side by side, cards stacked inside them.
const COLUMN_WIDTH = 280
const COLUMN_GAP = 20
const CARD_HEIGHT = 80
const CARD_GAP = 10

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  }
}

function px(value: string) {
  return Number.parseFloat(value) || 0
}

function layoutRect(element: Element): DOMRect {
  const column = element.closest<HTMLElement>('section[data-stage]')
  if (column) {
    const columnLeft =
      STAGE_KEYS.indexOf(column.dataset.stage as StageKey) * (COLUMN_WIDTH + COLUMN_GAP)
    if (element === column) return rect(columnLeft, 0, COLUMN_WIDTH, 1000)
    const card = element.closest('[data-deal-id]')
    if (card) {
      const place = [...column.querySelectorAll('[data-deal-id]')].indexOf(card)
      return rect(columnLeft + 10, 100 + place * (CARD_HEIGHT + CARD_GAP), COLUMN_WIDTH - 20, 80)
    }
  }
  // The card that follows the keyboard sits in a fixed box drawn where the held card started.
  const box = element.parentElement
  if (box?.style.position === 'fixed') {
    const { left, top, width, height } = box.style
    return rect(px(left), px(top), px(width), px(height))
  }
  return rect(0, 0, 0, 0)
}

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return layoutRect(this)
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

const column = (name: string) => screen.getByRole('region', { name })
const card = (name: RegExp) => screen.getByRole('button', { name })

function renderPipeline() {
  return renderWithProviders(<Pipeline />, {
    route: '/pipeline',
    path: '/pipeline',
    routes: [{ path: '/deals/:id', element: <p>Deal page</p> }],
  })
}

async function renderBoard(routes: Parameters<typeof mockApi>[0] = {}) {
  const fetchMock = mockApi({ 'GET /deals': DEALS, ...routes })
  const view = renderPipeline()
  await screen.findByRole('region', { name: 'Intro Call' })
  return { ...view, fetchMock }
}

function moveRequests(fetchMock: ReturnType<typeof mockApi>) {
  return fetchMock.mock.calls
    .filter(([, init]) => init?.method === 'POST')
    .map(([input, init]) => ({ url: String(input), body: JSON.parse(String(init?.body)) }))
}

/** The board, with the server holding its reply to each move until `server.reply()`. */
async function renderHeldBoard(routes: Parameters<typeof mockApi>[0]) {
  const fetchMock = mockApi(routes)
  let reply = () => {}
  const replied = new Promise<void>((resolve) => {
    reply = resolve
  })
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    init?.method === 'POST' ? replied.then(() => fetchMock(input, init)) : fetchMock(input, init),
  )
  const view = renderPipeline()
  await screen.findByRole('region', { name: 'Intro Call' })
  return { ...view, server: { reply: () => reply(), sent: () => moveRequests(fetchMock) } }
}

const DEAL_NAMES = DEALS.map((deal) => deal.name)

/** The names on a column's cards, top to bottom. */
function cardsIn(columnName: string) {
  return within(column(columnName))
    .queryAllByRole('button')
    .map((button) => DEAL_NAMES.find((name) => button.textContent?.startsWith(name)))
    .filter((name) => name !== undefined)
}

/** Focus a card and press Space to pick it up. */
async function lift(user: ReturnType<typeof renderPipeline>['user'], name: RegExp) {
  card(name).focus()
  await user.keyboard('[Space]')
}

describe('Pipeline', () => {
  it('shows "Loading…" while the deals load', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    )
    renderPipeline()
    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
  })

  it("says it couldn't load when the deals request fails", async () => {
    mockApi({ 'GET /deals': reply(500) })
    renderPipeline()
    expect(await screen.findByRole('alert')).toHaveTextContent(COULDNT_LOAD)
    expect(screen.queryByRole('region', { name: 'Intro Call' })).not.toBeInTheDocument()
  })

  it('shows the eight columns in stage order', async () => {
    await renderBoard()
    const names = screen
      .getAllByRole('region')
      .map((region) => region.getAttribute('aria-label'))
      .filter((name) => !name?.startsWith('Notifications'))
    expect(names).toEqual([
      'Intro Call',
      'Follow-up Intro Call',
      'Demo',
      'Pilot Planning & Pricing',
      'Pilot & Results',
      'Procurement & Contracting',
      'Won',
      'Lost',
    ])
  })

  it("shows each column's count, usual probability, value and expected revenue in short money", async () => {
    await renderBoard()

    const intro = within(column('Intro Call'))
    expect(intro.getByText('2 · 5%')).toBeInTheDocument()
    // 48,000 + 12,000; 48,000 × 5% + 12,000 × 30%
    expect(intro.getByText('$60k USD')).toBeInTheDocument()
    expect(intro.getByText('$6k USD')).toBeInTheDocument()

    const demo = within(column('Demo'))
    expect(demo.getByText('1 · 20%')).toBeInTheDocument()
    expect(demo.getByText('$100k USD')).toBeInTheDocument()
    expect(demo.getByText('$20k USD')).toBeInTheDocument()

    const won = within(column('Won'))
    expect(won.getByText('1 · 100%')).toBeInTheDocument()
    expect(won.getAllByText('$1.2M USD')).toHaveLength(2)

    const lost = within(column('Lost'))
    expect(lost.getByText('1 · 0%')).toBeInTheDocument()
    expect(lost.getByText('$5k USD')).toBeInTheDocument()
    expect(lost.getByText('$0 USD')).toBeInTheDocument()
  })

  it('shows "No deals" and $0 USD in an empty column', async () => {
    await renderBoard()
    const followUp = within(column('Follow-up Intro Call'))
    expect(followUp.getByText('No deals')).toBeInTheDocument()
    expect(followUp.getByText('0 · 10%')).toBeInTheDocument()
    expect(followUp.getAllByText('$0 USD')).toHaveLength(2)
    expect(followUp.getByRole('button', { name: 'Add deal' })).toBeInTheDocument()
    expect(within(column('Intro Call')).queryByText('No deals')).not.toBeInTheDocument()
  })

  it('shows a strip with the deals in each open stage and the open pipeline totals', async () => {
    await renderBoard()
    expect(screen.getByLabelText('2 deals in Intro Call')).toHaveTextContent('2')
    expect(screen.getByLabelText('0 deals in Follow-up Intro Call')).toBeInTheDocument()
    expect(screen.getByLabelText('1 deals in Demo')).toBeInTheDocument()
    expect(screen.getByLabelText('0 deals in Procurement & Contracting')).toBeInTheDocument()
    // Won and Lost aren't open stages, so they have no chip.
    expect(screen.queryByLabelText(/deals in Won/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/deals in Lost/)).not.toBeInTheDocument()

    // Open pipeline: 48,000 + 12,000 + 100,000, leaving out Won and Lost.
    expect(screen.getByText('Open pipeline').nextElementSibling).toHaveTextContent('$160,000 USD')
    // Expected: 2,400 + 3,600 + 20,000.
    expect(screen.getByText('Expected revenue').nextElementSibling).toHaveTextContent('$26,000 USD')
  })

  it('shows $0 USD for the open pipeline and "No deals" in every column when there are no deals', async () => {
    mockApi({ 'GET /deals': [] })
    renderPipeline()
    await screen.findByRole('region', { name: 'Intro Call' })
    expect(screen.getAllByText('No deals')).toHaveLength(8)
    expect(screen.getByText('Open pipeline').nextElementSibling).toHaveTextContent('$0 USD')
    expect(screen.getByText('Expected revenue').nextElementSibling).toHaveTextContent('$0 USD')
  })

  it("shows each card's name, organization, value, close date, contact and probability", async () => {
    await renderBoard()
    const harbor = within(card(/Harbor rollout/))
    expect(harbor.getByText('Harbor Clinic')).toBeInTheDocument()
    expect(harbor.getByText('$48,000 USD')).toBeInTheDocument()
    expect(harbor.getByText('31 Dec')).toBeInTheDocument()
    expect(harbor.getByText(/Ana Ruiz/)).toBeInTheDocument()
    expect(harbor.getByText('5%')).toBeInTheDocument()
    expect(harbor.queryByText('Late')).not.toBeInTheDocument()
    expect(harbor.queryByText('(set by hand)')).not.toBeInTheDocument()
  })

  it('marks a late card, a probability set by hand, and a missing organization or contact', async () => {
    await renderBoard()
    const late = within(card(/Lakeside pilot/))
    expect(late.getByText('Late')).toBeInTheDocument()
    expect(late.getByText('15 Jan')).toBeInTheDocument()
    expect(late.getByText('30%')).toBeInTheDocument()
    expect(late.getByText('(set by hand)')).toBeInTheDocument()
    expect(late.getByText('No organization')).toBeInTheDocument()
    expect(late.getByText('No contact')).toBeInTheDocument()
  })

  it("doesn't mark a closed deal late, even with a close date in the past", async () => {
    await renderBoard()
    expect(within(card(/Signed contract/)).queryByText('Late')).not.toBeInTheDocument()
    expect(within(card(/Dropped deal/)).queryByText('Late')).not.toBeInTheDocument()
  })

  it("opens the deal's page when a card is clicked", async () => {
    const { user, router } = await renderBoard()
    await user.click(card(/Northwind demo/))
    expect(await screen.findByText('Deal page')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/deals/3')
  })

  it("opens the deal's page when Enter is pressed on a card", async () => {
    const { user, router } = await renderBoard()
    card(/Harbor rollout/).focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Deal page')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/deals/1')
  })

  describe('Add deal', () => {
    const formRoutes = { 'GET /organizations': [], 'GET /contacts': [] }

    it("opens the deal form with the column's stage", async () => {
      const { user } = await renderBoard(formRoutes)
      await user.click(within(column('Demo')).getByRole('button', { name: 'Add deal' }))
      const dialog = await screen.findByRole('dialog', { name: 'Add deal' })
      expect(within(dialog).getByRole('combobox', { name: 'Stage' })).toHaveTextContent('Demo')
      expect(within(dialog).getByLabelText('Probability of close (%)')).toHaveValue('20')
    })

    it('opens the form at Intro Call from the page header, and closes it again', async () => {
      const { user } = await renderBoard(formRoutes)
      const buttons = screen.getAllByRole('button', { name: 'Add deal' })
      // The header's button comes before the eight columns' buttons.
      expect(buttons).toHaveLength(9)
      await user.click(buttons[0])
      const dialog = await screen.findByRole('dialog', { name: 'Add deal' })
      expect(within(dialog).getByRole('combobox', { name: 'Stage' })).toHaveTextContent(
        'Intro Call',
      )
      await user.click(within(dialog).getByRole('button', { name: 'Close' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })
  })

  describe('moving a card with the keyboard', () => {
    it('moves a card to the next column before the server replies, then sends the move', async () => {
      let saved = DEALS
      const moved = { ...rollout, stage: 'follow_up_intro_call' as const, probability: 10 }
      const { user, server } = await renderHeldBoard({
        'GET /deals': () => saved,
        'POST /deals/1/move': () => {
          saved = DEALS.map((deal) => (deal.id === moved.id ? moved : deal))
          return moved
        },
      })
      await lift(user, /Harbor rollout/)
      await user.keyboard('[ArrowRight]')
      await user.keyboard('[Space]')

      expect(cardsIn('Follow-up Intro Call')).toEqual(['Harbor rollout'])
      expect(cardsIn('Intro Call')).toEqual(['Lakeside pilot'])
      const followUp = within(column('Follow-up Intro Call'))
      expect(followUp.getByText('1 · 10%')).toBeInTheDocument()
      expect(followUp.getByText('$48k USD')).toBeInTheDocument()
      expect(followUp.getByText('$4.8k USD')).toBeInTheDocument()
      expect(screen.getByLabelText('1 deals in Intro Call')).toBeInTheDocument()

      server.reply()
      await waitFor(() =>
        expect(server.sent()).toEqual([
          { url: '/api/deals/1/move', body: { stage: 'follow_up_intro_call', index: 0 } },
        ]),
      )
      expect(await screen.findByText('Moved to Follow-up Intro Call')).toBeInTheDocument()
      expect(cardsIn('Follow-up Intro Call')).toEqual(['Harbor rollout'])
    })

    it('reorders a card within its column', async () => {
      let saved = DEALS
      const { user, server } = await renderHeldBoard({
        'GET /deals': () => saved,
        'POST /deals/1/move': () => {
          saved = [{ ...rollout, position: 1 }, { ...lakeside, position: 0 }, northwind]
          return { ...rollout, position: 1 }
        },
      })
      await lift(user, /Harbor rollout/)
      await user.keyboard('[ArrowDown]')
      await user.keyboard('[Space]')

      expect(cardsIn('Intro Call')).toEqual(['Lakeside pilot', 'Harbor rollout'])
      server.reply()
      await waitFor(() =>
        expect(server.sent()).toEqual([
          { url: '/api/deals/1/move', body: { stage: 'intro_call', index: 1 } },
        ]),
      )
      expect(await screen.findByText('Deal moved')).toBeInTheDocument()
      expect(cardsIn('Intro Call')).toEqual(['Lakeside pilot', 'Harbor rollout'])
    })

    it('places a card among the cards of the column it moves into', async () => {
      const { user, server } = await renderHeldBoard({
        'GET /deals': DEALS,
        'POST /deals/3/move': { ...northwind, stage: 'intro_call', probability: 5 },
      })
      await lift(user, /Northwind demo/)
      await user.keyboard('[ArrowLeft]')
      await user.keyboard('[ArrowLeft]')
      await user.keyboard('[Space]')

      expect(cardsIn('Intro Call')).toEqual(['Northwind demo', 'Harbor rollout', 'Lakeside pilot'])
      expect(cardsIn('Demo')).toEqual([])
      server.reply()
      await waitFor(() =>
        expect(server.sent()).toEqual([
          { url: '/api/deals/3/move', body: { stage: 'intro_call', index: 0 } },
        ]),
      )
    })

    it('puts the card back and says why when the server refuses the move', async () => {
      const { user, fetchMock } = await renderBoard({
        'POST /deals/3/move': reply(409, { detail: 'This deal was changed elsewhere.' }),
      })
      await lift(user, /Northwind demo/)
      await user.keyboard('[ArrowRight]')
      await user.keyboard('[Space]')

      expect(await screen.findByText('This deal was changed elsewhere.')).toBeInTheDocument()
      expect(moveRequests(fetchMock)).toEqual([
        { url: '/api/deals/3/move', body: { stage: 'pilot_planning_pricing', index: 0 } },
      ])
      expect(
        within(column('Demo')).getByRole('button', { name: /Northwind demo/ }),
      ).toBeInTheDocument()
      expect(within(column('Pilot Planning & Pricing')).getByText('No deals')).toBeInTheDocument()
    })

    it('sends nothing when a card is dropped where it started', async () => {
      const { user, fetchMock } = await renderBoard()
      await lift(user, /Harbor rollout/)
      await user.keyboard('[Space]')
      expect(moveRequests(fetchMock)).toEqual([])
      expect(
        within(column('Intro Call')).getByRole('button', { name: /Harbor rollout/ }),
      ).toBeInTheDocument()
    })

    it('puts the card back and sends nothing when Escape cancels the move', async () => {
      const { user, fetchMock } = await renderBoard()
      await lift(user, /Northwind demo/)
      await user.keyboard('[ArrowRight]')
      expect(
        within(column('Pilot Planning & Pricing')).getByRole('button', { name: /Northwind demo/ }),
      ).toBeInTheDocument()
      await user.keyboard('[Escape]')

      expect(
        within(column('Demo')).getByRole('button', { name: /Northwind demo/ }),
      ).toBeInTheDocument()
      expect(within(column('Pilot Planning & Pricing')).getByText('No deals')).toBeInTheDocument()
      expect(moveRequests(fetchMock)).toEqual([])
    })
  })

  describe('by touch', () => {
    it.each([
      [1440, 'Drag cards between stages, or up and down to reorder'],
      [820, 'Press and hold a card to drag it'],
      [390, 'Swipe between stages'],
    ])('says how to move around at %ipx', async (width, line) => {
      setWindowWidth(width)
      await renderBoard()
      expect(screen.getByText(line)).toBeInTheDocument()
    })

    it('has a Move button on each card, apart from on a computer', async () => {
      setWindowWidth(1279)
      await renderBoard()
      expect(screen.getAllByRole('button', { name: /^Move / })).toHaveLength(DEALS.length)
      setWindowWidth(1280)
      expect(screen.queryByRole('button', { name: /^Move / })).not.toBeInTheDocument()
    })

    it('has the eight stages to pick from on a phone only', async () => {
      setWindowWidth(390)
      await renderBoard()
      const stages = within(screen.getByRole('group', { name: 'Stages' }))
      expect(stages.getAllByRole('button')).toHaveLength(8)
      expect(stages.getByRole('button', { name: 'Won, 1 deal' })).toBeInTheDocument()
      setWindowWidth(820)
      expect(screen.queryByRole('group', { name: 'Stages' })).not.toBeInTheDocument()
    })

    async function moveWithButton(
      user: ReturnType<typeof renderPipeline>['user'],
      name: string,
      stage: string,
    ) {
      await user.click(screen.getByRole('button', { name: `Move ${name}` }))
      const list = await screen.findByRole('dialog', { name: `Move ${name}` })
      await user.click(within(list).getByRole('button', { name: stage }))
    }

    it('moves a deal to the top of the stage picked before the server replies', async () => {
      setWindowWidth(820)
      const { user, server } = await renderHeldBoard({
        'GET /deals': DEALS,
        'POST /deals/3/move': { ...northwind, stage: 'intro_call', probability: 5 },
      })
      await moveWithButton(user, 'Northwind demo', 'Intro Call')
      await waitFor(() =>
        expect(cardsIn('Intro Call')).toEqual([
          'Northwind demo',
          'Harbor rollout',
          'Lakeside pilot',
        ]),
      )
      expect(within(column('Intro Call')).getByText('$160k USD')).toBeInTheDocument()
      server.reply()
      await waitFor(() =>
        expect(server.sent()).toEqual([
          { url: '/api/deals/3/move', body: { stage: 'intro_call', index: 0 } },
        ]),
      )
    })

    it('puts the focus on the next card after a Move, or on "Add deal" when there’s none', async () => {
      setWindowWidth(820)
      const { user } = await renderHeldBoard({ 'GET /deals': DEALS })
      await moveWithButton(user, 'Harbor rollout', 'Demo')
      await waitFor(() => expect(card(/^Lakeside pilot/)).toHaveFocus())
      await moveWithButton(user, 'Lakeside pilot', 'Demo')
      await waitFor(() =>
        expect(
          within(column('Intro Call')).getByRole('button', { name: 'Add deal' }),
        ).toHaveFocus(),
      )
    })

    it('puts the card back and says why when the server refuses', async () => {
      setWindowWidth(820)
      const { user } = await renderBoard({
        'POST /deals/3/move': reply(409, { detail: 'This deal can’t move right now.' }),
      })
      await moveWithButton(user, 'Northwind demo', 'Won')
      expect(await screen.findByText('This deal can’t move right now.')).toBeInTheDocument()
      expect(cardsIn('Demo')).toEqual(['Northwind demo'])
    })

    it('shows a column’s exact total on a tap', async () => {
      const { user } = await renderBoard()
      const total = within(column('Won')).getByTestId('column-value')
      await user.pointer({ keys: '[TouchA]', target: total })
      expect(screen.getByRole('dialog')).toHaveTextContent('$1,200,000 USD')
    })
  })
})
