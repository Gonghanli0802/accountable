import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { makeDeal } from '../../test/deals'
import { groupByStage } from '../board'
import { StagePicker } from './StagePicker'

const columns = groupByStage([
  makeDeal({ name: 'One', stage: 'demo' }),
  makeDeal({ name: 'Two', stage: 'demo' }),
  makeDeal({ name: 'Three', stage: 'won' }),
])

it('has the eight stages with their counts, the one on screen marked, and asks for a tapped one', async () => {
  const onPick = vi.fn()
  render(<StagePicker columns={columns} onScreen="demo" onPick={onPick} />)
  const chips = screen.getAllByRole('button')
  expect(chips.map((chip) => chip.getAttribute('aria-label'))).toEqual([
    'Intro Call, 0 deals',
    'Follow-up Intro Call, 0 deals',
    'Demo, 2 deals',
    'Pilot Planning & Pricing, 0 deals',
    'Pilot & Results, 0 deals',
    'Procurement & Contracting, 0 deals',
    'Won, 1 deal',
    'Lost, 0 deals',
  ])
  expect(chips[2]).toHaveTextContent('Demo2')
  expect(chips.filter((chip) => chip.hasAttribute('aria-current'))).toEqual([chips[2]])
  await userEvent.click(chips[6])
  expect(onPick).toHaveBeenCalledExactlyOnceWith('won')
})
