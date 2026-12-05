import type { ReactNode } from 'react'

export function Badge({
  background,
  color,
  children,
}: {
  background: string
  color: string
  children: ReactNode
}) {
  return (
    <span className="badge" style={{ background, color }}>
      {children}
    </span>
  )
}
