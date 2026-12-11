import { describe, expect, it } from 'vitest'
import { matched } from './matched'

describe('matched', () => {
  it('splits a name around the text, ignoring case', () => {
    expect(matched('Lakeside Cardiac Rehab', 'CARD')).toEqual({
      before: 'Lakeside ',
      match: 'Card',
      after: 'iac Rehab',
    })
  })

  it('finds the first place the text appears, accents included', () => {
    expect(matched('José and José', ' josé ')).toEqual({
      before: '',
      match: 'José',
      after: ' and José',
    })
  })

  it('leaves the name whole when the text is not in it, or there is none', () => {
    expect(matched('Lakeside', 'river')).toEqual({ before: 'Lakeside', match: '', after: '' })
    expect(matched('Lakeside', '  ')).toEqual({ before: 'Lakeside', match: '', after: '' })
  })

  it('cuts in the right place after a letter whose lowercase is longer', () => {
    expect(matched('İstanbul Rehab', 'rehab')).toEqual({
      before: 'İstanbul ',
      match: 'Rehab',
      after: '',
    })
  })
})
