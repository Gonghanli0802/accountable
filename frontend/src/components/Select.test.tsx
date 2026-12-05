import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { Select, type Option } from './Select'

const stages: Option[] = [
  { value: 'intro_call', label: 'Intro call' },
  { value: 'demo', label: 'Demo' },
]

function Picker({ initial = '', onChange }: { initial?: string; onChange?: (v: string) => void }) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <label htmlFor="stage">Stage</label>
      <Select
        id="stage"
        value={value}
        onChange={(next) => {
          setValue(next)
          onChange?.(next)
        }}
        options={stages}
      />
    </>
  )
}

describe('Select', () => {
  it('shows the placeholder while nothing is chosen', () => {
    const { getByRole } = renderWithProviders(<Picker />)
    expect(getByRole('combobox', { name: 'Stage' })).toHaveTextContent('Choose…')
  })

  it('shows a custom placeholder', () => {
    const { getByRole } = renderWithProviders(
      <Select value="" onChange={() => {}} options={stages} placeholder="Any stage" />,
    )
    expect(getByRole('combobox')).toHaveTextContent('Any stage')
  })

  it('shows the label of the chosen value', () => {
    const { getByRole } = renderWithProviders(<Picker initial="demo" />)
    expect(getByRole('combobox', { name: 'Stage' })).toHaveTextContent('Demo')
  })

  it('lists the options and picks the one clicked', async () => {
    const onChange = vi.fn()
    const { user, getByRole, findByRole, getAllByRole } = renderWithProviders(
      <Picker onChange={onChange} />,
    )
    await user.click(getByRole('combobox', { name: 'Stage' }))
    await findByRole('listbox')
    expect(getAllByRole('option').map((o) => o.textContent)).toEqual(['Intro call', 'Demo'])

    await user.click(getByRole('option', { name: 'Demo' }))
    expect(onChange).toHaveBeenCalledWith('demo')
    expect(getByRole('combobox', { name: 'Stage' })).toHaveTextContent('Demo')
  })

  it("can't be opened while disabled", async () => {
    const { user, getByRole, queryByRole } = renderWithProviders(
      <Select value="" onChange={() => {}} options={stages} disabled />,
    )
    const select = getByRole('combobox')
    expect(select).toBeDisabled()
    await user.click(select)
    expect(queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('calls onBlur when focus leaves it', async () => {
    const onBlur = vi.fn()
    const { user, getByRole } = renderWithProviders(
      <>
        <Select value="" onChange={() => {}} options={stages} onBlur={onBlur} />
        <input aria-label="Next" />
      </>,
    )
    getByRole('combobox').focus()
    await user.tab()
    expect(onBlur).toHaveBeenCalled()
  })
})
