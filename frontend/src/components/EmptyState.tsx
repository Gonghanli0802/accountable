import type { ReactNode } from 'react'

export function EmptyState({ message, action }: { message: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div>{message}</div>
      {action}
    </div>
  )
}
