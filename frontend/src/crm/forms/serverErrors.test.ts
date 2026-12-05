import type { FieldValues, UseFormSetError } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, COULDNT_SAVE } from '../../lib/api'
import { OUT_OF_DATE, showServerErrors } from './serverErrors'

function show(error: unknown, fields: string[]) {
  const setError = vi.fn<UseFormSetError<FieldValues>>()
  showServerErrors(error, setError, fields)
  return setError
}

describe('showServerErrors', () => {
  it('shows each field error under its field, focusing the first', () => {
    const error = new ApiError(422, 'Some fields need attention.', {
      name: 'Enter a name',
      email: 'Enter a valid email address',
    })

    const setError = show(error, ['name', 'email'])

    expect(setError.mock.calls).toEqual([
      ['name', { type: 'server', message: 'Enter a name' }, { shouldFocus: true }],
      ['email', { type: 'server', message: 'Enter a valid email address' }, { shouldFocus: false }],
    ])
  })

  it('leaves out errors for fields the form doesn’t show when it shows others', () => {
    const error = new ApiError(422, 'Some fields need attention.', {
      deal_id: 'Choose a deal',
      description: 'Enter a description',
    })

    const setError = show(error, ['description'])

    expect(setError.mock.calls).toEqual([
      ['description', { type: 'server', message: 'Enter a description' }, { shouldFocus: true }],
    ])
  })

  it('says the page is out of date when only hidden fields have errors', () => {
    const error = new ApiError(422, 'Some fields need attention.', { deal_id: 'Choose a deal' })

    const setError = show(error, ['description'])

    expect(setError.mock.calls).toEqual([['root.server', { type: 'server', message: OUT_OF_DATE }]])
  })

  it('gives the general message for a 422 with no field errors', () => {
    const setError = show(new ApiError(422, 'Some fields need attention.'), ['name'])

    expect(setError.mock.calls).toEqual([
      ['root.server', { type: 'server', message: COULDNT_SAVE }],
    ])
  })

  it('shows the backend’s message for a conflict', () => {
    const setError = show(new ApiError(409, 'That stage has changed'), ['name'])

    expect(setError.mock.calls).toEqual([
      ['root.server', { type: 'server', message: 'That stage has changed' }],
    ])
  })

  it('gives the general message when the backend can’t be reached', () => {
    const setError = show(new ApiError(0, COULDNT_SAVE), ['name'])

    expect(setError.mock.calls).toEqual([
      ['root.server', { type: 'server', message: COULDNT_SAVE }],
    ])
  })
})
