import { Outlet } from 'react-router'
import { Rail, type RailItem } from './Rail'

export function Shell({ items }: { items: RailItem[] }) {
  return (
    <div className="shell">
      <Rail items={items} />
      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
