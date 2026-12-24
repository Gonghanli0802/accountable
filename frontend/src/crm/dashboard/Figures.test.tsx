import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Dashboard } from '../types'
import { Figures } from './Figures'

type FigureValues = Dashboard['figures']

function figures(overrides: Partial<FigureValues> = {}): FigureValues {
  return {
    revenue_won_this_month: 54000,
    revenue_won_last_month: 40000,
    open_pipeline: 512500,
    open_deal_count: 9,
    expected_revenue: 143250,
    overdue_follow_ups: 2,
    oldest_overdue: '2026-11-12',
    ...overrides,
  }
}

function renderFigures(overrides: Partial<FigureValues> = {}, today = '2026-12-05') {
  render(<Figures figures={figures(overrides)} today={today} />)
  return {
    revenue: screen.getByTestId('figure-revenue-won'),
    pipeline: screen.getByTestId('figure-open-pipeline'),
    expected: screen.getByTestId('figure-expected-revenue'),
    overdue: screen.getByTestId('figure-overdue'),
  }
}

describe('Figures', () => {
  it('shows the four figures with their labels, money in USD', () => {
    const { revenue, pipeline, expected, overdue } = renderFigures()

    expect(screen.getByRole('region', { name: 'Figures' })).toBeInTheDocument()
    expect(revenue).toHaveTextContent('Revenue won this month')
    expect(within(revenue).getByText('$54,000')).toBeInTheDocument()
    expect(within(revenue).getByText('USD')).toBeInTheDocument()
    expect(pipeline).toHaveTextContent('Open pipeline')
    expect(within(pipeline).getByText('$512,500')).toBeInTheDocument()
    expect(within(pipeline).getByText('9 open deals')).toBeInTheDocument()
    expect(expected).toHaveTextContent('Expected revenue')
    expect(within(expected).getByText('$143,250')).toBeInTheDocument()
    expect(within(expected).getByText('Value × probability of close')).toBeInTheDocument()
    expect(overdue).toHaveTextContent('Overdue follow-ups')
    expect(within(overdue).getByText('2')).toBeInTheDocument()
  })

  it('shows a rise in revenue on last month', () => {
    const { revenue } = renderFigures({
      revenue_won_this_month: 54000,
      revenue_won_last_month: 40000,
    })

    expect(within(revenue).getByText('↑ $14,000 USD')).toBeInTheDocument()
    expect(revenue).toHaveTextContent('↑ $14,000 USD on November')
  })

  it('shows a fall in revenue on last month', () => {
    const { revenue } = renderFigures({
      revenue_won_this_month: 30000,
      revenue_won_last_month: 40000,
    })

    expect(within(revenue).getByText('↓ $10,000 USD')).toBeInTheDocument()
    expect(revenue).toHaveTextContent('↓ $10,000 USD on November')
  })

  it('says when revenue is the same as last month, naming last month across a new year', () => {
    const { revenue } = renderFigures(
      { revenue_won_this_month: 20000, revenue_won_last_month: 20000 },
      '2027-01-10',
    )

    expect(within(revenue).getByText('Same as December')).toBeInTheDocument()
  })

  it('says "deal" for a single open deal', () => {
    const { pipeline } = renderFigures({ open_deal_count: 1 })

    expect(within(pipeline).getByText('1 open deal')).toBeInTheDocument()
  })

  it('gives the date of the oldest overdue follow-up', () => {
    const { overdue } = renderFigures({ overdue_follow_ups: 3, oldest_overdue: '2026-11-12' })

    expect(within(overdue).getByText('Oldest from 12 Nov')).toBeInTheDocument()
  })

  it('says "Nothing overdue" when no follow-up is overdue', () => {
    const { overdue } = renderFigures({ overdue_follow_ups: 0, oldest_overdue: null })

    expect(within(overdue).getByText('0')).toBeInTheDocument()
    expect(within(overdue).getByText('Nothing overdue')).toBeInTheDocument()
  })

  it('passes on each figure’s length, which sets how small it’s drawn', () => {
    const { revenue, pipeline, overdue } = renderFigures({
      revenue_won_this_month: 1250000,
      open_pipeline: 100000000,
    })
    const length = (text: string, figure: HTMLElement) =>
      within(figure).getByText(text).style.getPropertyValue('--characters')

    expect(length('$1,250,000', revenue)).toBe('10')
    expect(length('$100,000,000', pipeline)).toBe('12')
    expect(length('2', overdue)).toBe('1')
  })

  it('shows zero figures for an empty CRM', () => {
    const { revenue, pipeline, expected } = renderFigures({
      revenue_won_this_month: 0,
      revenue_won_last_month: 0,
      open_pipeline: 0,
      open_deal_count: 0,
      expected_revenue: 0,
      overdue_follow_ups: 0,
      oldest_overdue: null,
    })

    expect(within(revenue).getByText('$0')).toBeInTheDocument()
    expect(within(revenue).getByText('Same as November')).toBeInTheDocument()
    expect(within(pipeline).getByText('$0')).toBeInTheDocument()
    expect(within(pipeline).getByText('0 open deals')).toBeInTheDocument()
    expect(within(expected).getByText('$0')).toBeInTheDocument()
  })
})
