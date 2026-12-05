import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Badge } from './Badge'

it('shows its label in the colours it is given', () => {
  render(
    <Badge background="rgb(1, 2, 3)" color="rgb(4, 5, 6)">
      Qualified
    </Badge>,
  )
  const badge = screen.getByText('Qualified')
  expect(badge).toHaveStyle({ background: 'rgb(1, 2, 3)', color: 'rgb(4, 5, 6)' })
})
