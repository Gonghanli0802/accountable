import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LateBadge, STATUS_LABELS, StageBadge, StatusBadge, Unlinked } from './badges'

describe('badges', () => {
  it('names the stage in its color, with readable text', () => {
    render(<StageBadge stage="procurement_contracting" />)

    const badge = screen.getByText('Procurement & Contracting')
    expect(badge.style.color).toBe('var(--white)')
  })

  it('uses dark text on a light stage', () => {
    render(<StageBadge stage="intro_call" />)

    expect(screen.getByText('Intro Call').style.color).toBe('var(--midnight)')
  })

  it('labels each contact status', () => {
    render(
      <>
        <StatusBadge status="lead" />
        <StatusBadge status="qualified" />
        <StatusBadge status="customer" />
      </>,
    )

    for (const label of Object.values(STATUS_LABELS)) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
  })

  it('marks a late follow-up', () => {
    render(<LateBadge />)

    expect(screen.getByText('Late')).toBeInTheDocument()
  })

  it('shows where a link was removed', () => {
    render(<Unlinked>No organization</Unlinked>)

    expect(screen.getByText('No organization')).toBeInTheDocument()
  })
})
