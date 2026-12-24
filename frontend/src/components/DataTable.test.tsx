import { createColumnHelper } from '@tanstack/react-table'
import { fireEvent } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { DataTable } from './DataTable'

type Org = { id: number; name: string; industry: string; value: number }

const orgs: Org[] = [
  { id: 1, name: 'Beacon Health', industry: 'Clinic', value: 300 },
  { id: 2, name: 'Acme Care', industry: 'Hospital', value: 100 },
  { id: 3, name: 'Cedar Rehab', industry: 'Clinic', value: 200 },
]

const column = createColumnHelper<Org>()

const columns = [
  column.accessor('name', { header: 'Name', meta: { className: 'name-cell' } }),
  column.accessor('industry', { header: 'Industry' }),
  column.accessor('value', { header: 'Value', meta: { right: true } }),
  column.display({
    id: 'actions',
    header: 'Actions',
    enableSorting: false,
    cell: ({ row }) => <button type="button">Edit {row.original.name}</button>,
  }),
]

type Extra = Partial<Parameters<typeof DataTable<Org>>[0]>

function renderTable(extra: Extra = {}) {
  return renderWithProviders(
    <DataTable<Org>
      data={orgs}
      columns={columns}
      searchText={(org) => `${org.name} ${org.industry}`}
      searchLabel="Search organizations"
      defaultSort={[{ id: 'name', desc: false }]}
      empty={<p>No organizations yet</p>}
      rowKey={(org) => org.id}
      {...extra}
    />,
  )
}

/** The first cell of each body row, top to bottom. */
function names(rows: HTMLElement[]) {
  return rows.slice(1).map((row) => row.querySelector('td')?.textContent)
}

describe('DataTable', () => {
  it('shows every row, sorted by the default sort, with its cells', () => {
    const { getAllByRole, getByRole } = renderTable()
    expect(names(getAllByRole('row'))).toEqual(['Beacon Health', 'Acme Care', 'Cedar Rehab'].sort())
    expect(getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'ascending')
    expect(getByRole('button', { name: 'Edit Acme Care' })).toBeInTheDocument()
  })

  it('sorts by a heading when it is clicked, and reverses on a second click', async () => {
    const { user, getAllByRole, getByRole } = renderTable()

    await user.click(getByRole('button', { name: 'Value' }))
    expect(names(getAllByRole('row'))).toEqual(['Acme Care', 'Cedar Rehab', 'Beacon Health'])
    expect(getByRole('columnheader', { name: /Value/ })).toHaveAttribute('aria-sort', 'ascending')
    expect(getByRole('columnheader', { name: /Name/ })).not.toHaveAttribute('aria-sort')

    await user.click(getByRole('button', { name: 'Value' }))
    expect(names(getAllByRole('row'))).toEqual(['Beacon Health', 'Cedar Rehab', 'Acme Care'])
    expect(getByRole('columnheader', { name: /Value/ })).toHaveAttribute('aria-sort', 'descending')

    await user.click(getByRole('button', { name: 'Value' }))
    expect(names(getAllByRole('row'))).toEqual(['Acme Care', 'Cedar Rehab', 'Beacon Health'])
  })

  it("doesn't offer sorting on a column that can't be sorted", () => {
    const { getByRole, queryByRole } = renderTable()
    expect(getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument()
    expect(queryByRole('button', { name: 'Actions' })).not.toBeInTheDocument()
  })

  it('shows only the rows that match the search, ignoring case and spaces', async () => {
    const { user, getAllByRole, getByRole } = renderTable()
    await user.type(getByRole('searchbox', { name: 'Search organizations' }), '  CLINIC ')
    expect(names(getAllByRole('row'))).toEqual(['Beacon Health', 'Cedar Rehab'])
  })

  it('says when nothing matches the search', async () => {
    const { user, getByRole, getByText, queryByRole } = renderTable()
    await user.type(getByRole('searchbox', { name: 'Search organizations' }), ' xyz ')
    expect(getByText("No matches for 'xyz'")).toBeInTheDocument()
    expect(queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows the empty state when there are no rows at all', () => {
    const { getByText, queryByRole } = renderTable({ data: [] })
    expect(getByText('No organizations yet')).toBeInTheDocument()
    expect(queryByRole('table')).not.toBeInTheDocument()
  })

  it('applies a filter together with the search', async () => {
    const { user, getAllByRole, getByRole } = renderTable({
      filter: (org) => org.value >= 200,
    })
    expect(names(getAllByRole('row'))).toEqual(['Beacon Health', 'Cedar Rehab'])

    await user.type(getByRole('searchbox', { name: 'Search organizations' }), 'cedar')
    expect(names(getAllByRole('row'))).toEqual(['Cedar Rehab'])
  })

  it('says there are no matches when the filter leaves nothing and there is no search', () => {
    const { getByText } = renderTable({ filter: () => false })
    expect(getByText('No matches')).toBeInTheDocument()
  })

  it('shows tools beside the search box', () => {
    const { getByRole } = renderTable({ tools: <button type="button">Open only</button> })
    expect(getByRole('button', { name: 'Open only' })).toBeInTheDocument()
  })

  it('lets the page control the search', async () => {
    function Page() {
      const [query, setQuery] = useState('acme')
      return (
        <>
          <p>Searching for {query || 'everything'}</p>
          <DataTable<Org>
            data={orgs}
            columns={columns}
            searchText={(org) => org.name}
            searchLabel="Search organizations"
            defaultSort={[{ id: 'name', desc: false }]}
            empty={<p>No organizations yet</p>}
            rowKey={(org) => org.id}
            query={query}
            onQueryChange={setQuery}
          />
        </>
      )
    }
    const { user, getAllByRole, getByRole, getByText } = renderWithProviders(<Page />)
    const search = getByRole('searchbox', { name: 'Search organizations' })
    expect(search).toHaveValue('acme')
    expect(names(getAllByRole('row'))).toEqual(['Acme Care'])

    await user.clear(search)
    expect(getByText('Searching for everything')).toBeInTheDocument()
    expect(names(getAllByRole('row'))).toHaveLength(3)

    await user.type(search, 'cedar')
    expect(getByText('Searching for cedar')).toBeInTheDocument()
    expect(names(getAllByRole('row'))).toEqual(['Cedar Rehab'])
  })

  it('shows group headings over their columns', () => {
    const grouped = [
      column.accessor('name', { header: 'Name' }),
      column.group({
        id: 'details',
        header: 'Details',
        columns: [column.accessor('industry', { header: 'Industry', enableSorting: false })],
      }),
      column.display({ id: 'actions', header: 'Actions', enableSorting: false }),
    ]
    const { getByRole, getAllByRole } = renderTable({ columns: grouped })
    expect(getByRole('columnheader', { name: 'Details' })).toBeInTheDocument()
    expect(getByRole('columnheader', { name: 'Industry' })).toBeInTheDocument()
    expect(getAllByRole('columnheader', { name: 'Actions' })).toHaveLength(1)
  })

  it('is marked as scrolled sideways while it is, for the shadow beside the names', () => {
    const { getByRole } = renderTable()
    const panel = getByRole('table').closest('.table-panel')!
    expect(panel).not.toHaveClass('scrolled')
    fireEvent.scroll(panel, { target: { scrollLeft: 40 } })
    expect(panel).toHaveClass('scrolled')
    fireEvent.scroll(panel, { target: { scrollLeft: 0 } })
    expect(panel).not.toHaveClass('scrolled')
  })

  it('slides what the keyboard reaches out from behind the names, but not the names', async () => {
    const { user, getByRole } = renderTable()
    const panel = getByRole('table').closest('.table-panel')!
    const value = getByRole('button', { name: 'Value' })
    const names = getByRole('columnheader', { name: /Name/ })
    // jsdom lays nothing out: the names end at 128px, and "Value" starts at 90px, behind them.
    getByRole('button', { name: 'Industry' }).focus()
    vi.spyOn(names, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 128, 44))
    vi.spyOn(value, 'getBoundingClientRect').mockReturnValue(new DOMRect(90, 0, 60, 44))
    await new Promise(requestAnimationFrame)
    panel.scrollLeft = 200
    await user.tab()
    expect(value).toHaveFocus()
    await vi.waitFor(() => expect(panel.scrollLeft).toBe(200 - 38 - 12))

    panel.scrollLeft = 200
    getByRole('button', { name: /^Name/ }).focus()
    await new Promise(requestAnimationFrame)
    expect(panel.scrollLeft).toBe(200)
  })
})
