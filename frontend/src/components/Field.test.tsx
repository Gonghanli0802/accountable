import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../test/render'
import { Field } from './Field'
import { Select } from './Select'

describe('Field', () => {
  it('labels its input', () => {
    const { getByLabelText, queryByText } = renderWithProviders(
      <Field id="name" label="Name">
        <input />
      </Field>,
    )
    const input = getByLabelText('Name')
    expect(input).toHaveAttribute('id', 'name')
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(queryByText('(optional)')).not.toBeInTheDocument()
  })

  it('marks an optional field', () => {
    const { getByLabelText } = renderWithProviders(
      <Field id="website" label="Website" optional>
        <input />
      </Field>,
    )
    expect(getByLabelText('Website (optional)')).toBeInTheDocument()
  })

  it('shows a hint', () => {
    const { getByText } = renderWithProviders(
      <Field id="value" label="Value" hint={<small>In US dollars</small>}>
        <input />
      </Field>,
    )
    expect(getByText('In US dollars')).toBeInTheDocument()
  })

  it('shows the error and ties it to the input', () => {
    const { getByLabelText } = renderWithProviders(
      <Field id="name" label="Name" error="Enter a name">
        <input />
      </Field>,
    )
    const input = getByLabelText('Name')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Enter a name')
  })

  it('marks a component input, such as a select, as invalid', () => {
    function Stage() {
      const [stage, setStage] = useState('')
      return (
        <Field id="stage" label="Stage" error="Choose a stage">
          <Select value={stage} onChange={setStage} options={[{ value: 'demo', label: 'Demo' }]} />
        </Field>
      )
    }
    const { getByRole } = renderWithProviders(<Stage />)
    const select = getByRole('combobox', { name: 'Stage' })
    expect(select).toHaveAttribute('aria-invalid', 'true')
    expect(select).toHaveAccessibleDescription('Choose a stage')
  })

  it("doesn't mark a valid component input as invalid", () => {
    const { getByRole } = renderWithProviders(
      <Field id="stage" label="Stage">
        <Select value="" onChange={() => {}} options={[{ value: 'demo', label: 'Demo' }]} />
      </Field>,
    )
    expect(getByRole('combobox', { name: 'Stage' })).not.toHaveAttribute('aria-invalid')
  })
})
