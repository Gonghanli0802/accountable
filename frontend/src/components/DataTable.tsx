import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type TableOptions,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, Search } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'

export type { ColumnDef }

declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    /** Right-align the column (money and numbers). */
    right?: boolean
    className?: string
  }
}

type Props<T> = {
  data: T[]
  /** Columns made with createColumnHelper, whose value types differ from column to column. */
  columns: TableOptions<T>['columns']
  /** The text the search box matches, for each row. */
  searchText: (row: T) => string
  searchLabel: string
  defaultSort: SortingState
  /** "No organizations yet", with its button. */
  empty: ReactNode
  /** Anything to show beside the search box, such as a filter. */
  tools?: ReactNode
  rowKey: (row: T) => string | number
  /** Pass these to control the search box from the page, such as to count a filter's matches. */
  query?: string
  onQueryChange?: (query: string) => void
  /** Rows to show after the search, before sorting: for a filter that works with the search. */
  filter?: (row: T) => boolean
}

/** A table with a search box over the chosen columns, sorting by heading, and row actions. */
export function DataTable<T>(props: Props<T>) {
  const { data, columns, searchText, searchLabel, defaultSort, empty, tools, rowKey, filter } =
    props
  const [ownQuery, setOwnQuery] = useState('')
  const query = props.query ?? ownQuery
  const setQuery = props.onQueryChange ?? setOwnQuery
  const [sorting, setSorting] = useState<SortingState>(defaultSort)
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const found = q ? data.filter((row) => searchText(row).toLowerCase().includes(q)) : data
    return filter ? found.filter(filter) : found
  }, [data, query, searchText, filter])

  // TanStack Table's functions can't be memoized by the React Compiler, which this app doesn't use.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId: (row) => String(rowKey(row)),
    enableSortingRemoval: false,
    sortDescFirst: false,
  })

  return (
    <>
      <div className="table-tools">
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            placeholder={searchLabel}
            aria-label={searchLabel}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {tools}
      </div>
      <div className="panel table-panel">
        {data.length === 0 ? (
          <div className="table-empty">{empty}</div>
        ) : rows.length === 0 ? (
          <div className="table-empty">
            {query.trim() ? `No matches for '${query.trim()}'` : 'No matches'}
          </div>
        ) : (
          <table className="table">
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const sorted = header.column.getIsSorted()
                    const meta = header.column.columnDef.meta
                    const className =
                      [meta?.right ? 'right' : '', meta?.className ?? ''].join(' ').trim() ||
                      undefined
                    return (
                      <th
                        key={header.id}
                        className={className}
                        aria-sort={
                          sorted === 'asc'
                            ? 'ascending'
                            : sorted === 'desc'
                              ? 'descending'
                              : undefined
                        }
                      >
                        {header.column.getCanSort() ? (
                          <button
                            type="button"
                            className="sort-button"
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {sorted === 'asc' && <ArrowUp size={13} aria-hidden="true" />}
                            {sorted === 'desc' && <ArrowDown size={13} aria-hidden="true" />}
                          </button>
                        ) : header.isPlaceholder ? null : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </th>
                    )
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id}>
                  {row.getVisibleCells().map((cell) => {
                    const meta = cell.column.columnDef.meta
                    const className =
                      [meta?.right ? 'right' : '', meta?.className ?? ''].join(' ').trim() ||
                      undefined
                    return (
                      <td key={cell.id} className={className}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
