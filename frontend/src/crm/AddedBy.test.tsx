import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AddedBy, AddedByShort } from './AddedBy'

const ADDED = { created_at: '2026-12-03T10:15:00', updated_at: '2026-12-03T10:15:00' }

describe('AddedBy', () => {
  it('says who added the record and when, with their initials', () => {
    const { container } = render(
      <AddedBy record={{ ...ADDED, added_by: 'Nina Hart', changed_by: null }} />,
    )
    expect(container).toHaveTextContent('Added by Nina Hart · 3 Dec 2026')
    expect(screen.getByText('Nina Hart').tagName).toBe('B')
    expect(screen.getByText('NH')).toHaveAttribute('aria-hidden', 'true')
    expect(container).not.toHaveTextContent('Last changed')
  })

  it('says who last changed it once someone has', () => {
    const { container } = render(
      <AddedBy
        record={{
          created_at: '2026-12-03T10:15:00',
          updated_at: '2026-12-09T16:40:00',
          added_by: 'Nina Hart',
          changed_by: 'Sam Okoro',
        }}
      />,
    )
    expect(container).toHaveTextContent('Added by Nina Hart · 3 Dec 2026')
    expect(container).toHaveTextContent('Last changed by Sam Okoro · 9 Dec 2026')
    expect(screen.getByText('SO')).toBeInTheDocument()
  })

  it('says "Sample data", with no circle, for a record nobody added', () => {
    const { container } = render(
      <AddedBy record={{ ...ADDED, added_by: null, changed_by: null }} />,
    )
    expect(container).toHaveTextContent(/^Sample data$/)
    expect(container.querySelector('.initials')).toBeNull()
  })

  it('shows who changed a sample record', () => {
    const { container } = render(
      <AddedBy record={{ ...ADDED, added_by: null, changed_by: 'casey' }} />,
    )
    expect(container).toHaveTextContent('Sample data')
    expect(container).toHaveTextContent('Last changed by casey · 3 Dec 2026')
    expect(screen.getByText('C')).toBeInTheDocument()
  })
})

describe('AddedByShort', () => {
  it('ends a timeline line with the name and a small circle', () => {
    const { container } = render(<AddedByShort name="Sam Okoro" />)
    expect(container).toHaveTextContent('SOSam Okoro')
    expect(container.querySelector('.initials-xs')).toHaveTextContent('SO')
  })

  it('says "Sample data" with no circle', () => {
    const { container } = render(<AddedByShort name={null} />)
    expect(container).toHaveTextContent(/^Sample data$/)
    expect(container.querySelector('.initials')).toBeNull()
  })
})
