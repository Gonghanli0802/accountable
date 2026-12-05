import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FormFooter } from './FormFooter'

describe('FormFooter', () => {
  it('shows Cancel and Save, and no error', async () => {
    const onCancel = vi.fn()
    render(<FormFooter pending={false} onCancel={onCancel} />)

    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })

  it('shows the error for the whole form', () => {
    render(<FormFooter pending={false} onCancel={() => {}} error="Couldn't save." />)

    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't save.")
  })

  it('turns Save off while saving, and takes another label', () => {
    render(<FormFooter pending onCancel={() => {}} saveLabel="Log activity" />)

    expect(screen.getByRole('button', { name: 'Log activity' })).toBeDisabled()
  })
})
