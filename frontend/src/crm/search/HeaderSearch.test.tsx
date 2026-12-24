import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockApi, reply } from '../../test/api'
import { renderWithProviders } from '../../test/render'
import { HeaderSearch, SEARCH_LABEL, SEARCH_PAUSE_MS } from './HeaderSearch'
import { SearchTextProvider } from './searchText'
import type { SearchResults } from './useSearch'

const NONE = { total: 0, results: [] }

const CAR: SearchResults = {
  organizations: {
    total: 2,
    results: [
      { id: 1, name: 'Lakeside Cardiac Rehab', industry: 'Cardiac rehab' },
      { id: 2, name: 'Carver Clinic', industry: null },
    ],
  },
  contacts: {
    total: 7,
    results: [
      { id: 11, name: 'Carla Mendes', organization_name: 'Lakeside Cardiac Rehab' },
      { id: 12, name: 'Oscar Ruiz', organization_name: null },
      { id: 13, name: 'Caroline Wu', organization_name: 'Harbor' },
      { id: 14, name: 'Carmen Ito', organization_name: 'Harbor' },
      { id: 15, name: 'Ricardo Ames', organization_name: 'Harbor' },
    ],
  },
  deals: {
    total: 1,
    results: [{ id: 21, name: 'Cardio pilot', organization_name: 'Harbor', stage: 'demo' }],
  },
}

function Address() {
  return <p data-testid="address">{useLocation().pathname}</p>
}

function renderSearch() {
  const view = renderWithProviders(
    <SearchTextProvider>
      <HeaderSearch />
      <Address />
      <button type="button">Elsewhere</button>
      <Link to="/contacts">Contacts</Link>
    </SearchTextProvider>,
  )
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  return { ...view, user, box: screen.getByRole('combobox', { name: SEARCH_LABEL }) }
}

/** Type, then let the pause pass, so the search goes out. */
async function search(user: ReturnType<typeof userEvent.setup>, box: HTMLElement, text: string) {
  await user.type(box, text)
  await act(() => vi.advanceTimersByTimeAsync(SEARCH_PAUSE_MS))
}

const options = () => screen.getAllByRole('option')
const chosen = () => screen.getByRole('option', { selected: true })

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('HeaderSearch', () => {
  it('is a combobox with the placeholder, and shows nothing before typing', () => {
    const { box } = renderSearch()
    expect(box).toHaveAttribute('placeholder', 'Search orgs, contacts, deals')
    expect(box).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('searches only after a pause', async () => {
    const fetchMock = mockApi({ 'GET /search?q=car': CAR })
    const { user, box } = renderSearch()
    await user.type(box, 'car')
    expect(fetchMock).not.toHaveBeenCalled()
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_PAUSE_MS))
    expect(await screen.findByRole('listbox')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows the groups in order with their counts, the match in bold, and each line', async () => {
    mockApi({ 'GET /search?q=car': CAR })
    const { user, box } = renderSearch()
    await search(user, box, 'car')

    const groups = within(await screen.findByRole('listbox')).getAllByRole('group')
    expect(
      groups.map((group) => group.getAttribute('aria-labelledby') && group.firstChild?.textContent),
    ).toEqual(['Organizations2', 'Contacts7', 'Deals1'])
    expect(box).toHaveAttribute('aria-expanded', 'true')
    expect(options()).toHaveLength(8)
    expect(within(groups[1]).getAllByRole('option')).toHaveLength(5)

    const lakeside = options()[0]
    expect(lakeside).toHaveTextContent('Lakeside Cardiac RehabCardiac rehab')
    expect(within(lakeside).getByText('Car').tagName).toBe('B')
    expect(options()[1]).toHaveTextContent(/^Carver Clinic$/)
    expect(options()[3]).toHaveTextContent('Oscar RuizNo organization')
    expect(options()[7]).toHaveTextContent('Cardio pilotHarbor · Demo')
  })

  it('leaves out a group with no matches', async () => {
    mockApi({ 'GET /search?q=pilot': { ...CAR, organizations: NONE, contacts: NONE } })
    const { user, box } = renderSearch()
    await search(user, box, 'pilot')
    const groups = within(await screen.findByRole('listbox')).getAllByRole('group')
    expect(groups).toHaveLength(1)
    expect(groups[0]).toHaveTextContent('Deals1')
  })

  it('announces the number of results', async () => {
    mockApi({ 'GET /search?q=car': CAR })
    const { user, box } = renderSearch()
    await search(user, box, 'car')
    expect(await screen.findByRole('status')).toHaveTextContent('10 results')
  })

  it('says when nothing matches', async () => {
    mockApi({ 'GET /search?q=xyz': { organizations: NONE, contacts: NONE, deals: NONE } })
    const { user, box } = renderSearch()
    await search(user, box, 'xyz')
    expect(await screen.findByText("No matches for 'xyz'", { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent("No matches for 'xyz'")
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })

  it("says when it couldn't search", async () => {
    mockApi({ 'GET /search?q=car': reply(500) })
    const { user, box } = renderSearch()
    await search(user, box, 'car')
    expect(await screen.findByText("Couldn't search", { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent("Couldn't search")
  })

  it('shows nothing, and asks nothing, for spaces only', async () => {
    const fetchMock = mockApi({})
    const { user, box } = renderSearch()
    await search(user, box, '   ')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('searches the text without the spaces at either end', async () => {
    mockApi({ 'GET /search?q=car': CAR })
    const { user, box } = renderSearch()
    await search(user, box, '  car ')
    expect(await screen.findByRole('listbox')).toBeInTheDocument()
  })

  it('moves through the results with the arrow keys, and Enter opens the chosen one', async () => {
    mockApi({ 'GET /search?q=car': CAR })
    const { user, box } = renderSearch()
    await search(user, box, 'car')
    await screen.findByRole('listbox')

    expect(chosen()).toHaveTextContent('Lakeside Cardiac Rehab')
    expect(box).toHaveAttribute('aria-activedescendant', chosen().id)
    await user.keyboard('{ArrowDown}{ArrowDown}')
    expect(chosen()).toHaveTextContent('Carla Mendes')
    await user.keyboard('{ArrowUp}')
    expect(chosen()).toHaveTextContent('Carver Clinic')
    // Up from the first wraps round to the last.
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(chosen()).toHaveTextContent('Cardio pilot')
    expect(box).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(screen.getByTestId('address')).toHaveTextContent('/deals/21')
    expect(box).toHaveValue('')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it("won't choose, open or announce the last search's results until the new one's are in", async () => {
    const health: SearchResults = {
      organizations: { total: 1, results: [{ id: 5, name: 'Beta Health', industry: null }] },
      contacts: NONE,
      deals: NONE,
    }
    let answer!: () => void
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (new URL(String(input), 'http://localhost').searchParams.get('q') === 'car')
        return new Response(JSON.stringify(CAR))
      await new Promise<void>((resolve) => (answer = resolve))
      return new Response(JSON.stringify(health))
    })
    vi.stubGlobal('fetch', fetchMock)
    const { user, box } = renderSearch()
    await search(user, box, 'car')
    await screen.findByRole('listbox')
    const address = screen.getByTestId('address')

    // Typing "beta" over "car": car's results stay in view during the pause, but are out of reach.
    await user.type(box, 'beta', { initialSelectionStart: 0, initialSelectionEnd: 3 })
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.queryByRole('option', { selected: true })).not.toBeInTheDocument()
    expect(box).not.toHaveAttribute('aria-activedescendant')
    expect(screen.getByRole('status')).toHaveTextContent('')
    await user.keyboard('{ArrowDown}{Enter}')
    expect(address).toHaveTextContent(/^\/$/)

    // The pause is over and the search has gone out, but its answer hasn't come back.
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_PAUSE_MS))
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    await user.keyboard('{Enter}')
    expect(address).toHaveTextContent(/^\/$/)

    await act(async () => answer())
    expect(await screen.findByRole('option', { selected: true })).toHaveTextContent('Beta Health')
    expect(screen.getByRole('status')).toHaveTextContent('1 result')
    await user.keyboard('{Enter}')
    expect(address).toHaveTextContent('/organizations/5')
  })

  it('opens a result that is clicked', async () => {
    mockApi({ 'GET /search?q=car': CAR })
    const { user, box } = renderSearch()
    await search(user, box, 'car')
    await user.hover(await screen.findByRole('option', { name: /Carla Mendes/ }))
    expect(chosen()).toHaveTextContent('Carla Mendes')
    await user.click(screen.getByRole('option', { name: /Carla Mendes/ }))
    expect(screen.getByTestId('address')).toHaveTextContent('/contacts/11')
    expect(box).toHaveValue('')
  })

  it('closes on Escape and keeps the text; the down arrow opens it again', async () => {
    mockApi({ 'GET /search?q=car': CAR })
    const { user, box } = renderSearch()
    await search(user, box, 'car')
    await screen.findByRole('listbox')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(box).toHaveValue('car')
    expect(box).toHaveFocus()

    await user.keyboard('{ArrowDown}')
    expect(await screen.findByRole('listbox')).toBeInTheDocument()
  })

  it('closes when the focus leaves the box', async () => {
    mockApi({ 'GET /search?q=car': CAR })
    const { user, box } = renderSearch()
    await search(user, box, 'car')
    await screen.findByRole('listbox')
    await user.tab()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(box).toHaveValue('car')
  })

  it('closes on a click elsewhere, but not on a click in the box', async () => {
    mockApi({ 'GET /search?q=car': CAR })
    const { user, box } = renderSearch()
    await search(user, box, 'car')
    await screen.findByRole('listbox')
    await user.click(box)
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('is empty on another page', async () => {
    const { user, box } = renderSearch()
    await user.type(box, 'car')
    await user.click(screen.getByRole('link', { name: 'Contacts' }))
    expect(screen.getByTestId('address')).toHaveTextContent('/contacts')
    expect(box).toHaveValue('')
  })

  it('asks again for every search, so it finds what teammates just added', async () => {
    let calls = 0
    mockApi({
      'GET /search?q=car': () => {
        calls += 1
        return calls === 1 ? { ...CAR, deals: NONE } : CAR
      },
    })
    const { user, box } = renderSearch()
    await search(user, box, 'car')
    await screen.findByRole('listbox')
    expect(screen.queryByText('Cardio pilot')).not.toBeInTheDocument()

    await user.clear(box)
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_PAUSE_MS))
    await search(user, box, 'car')
    expect(await screen.findByText('pilot', { exact: false })).toBeInTheDocument()
    expect(calls).toBe(2)
  })
})
