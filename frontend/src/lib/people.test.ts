import { describe, expect, it } from 'vitest'
import { initials } from './people'

describe('initials', () => {
  it.each([
    ['Nina Hart', 'NH'],
    ['Mary Ann de la Cruz', 'MC'],
    ['casey', 'C'],
    ['sam.okoro', 'SO'],
  ])('gives %s the initials %s', (name, expected) => {
    expect(initials(name)).toBe(expected)
  })

  it('gives nothing for a name with no letters', () => {
    expect(initials(' . ')).toBe('')
  })
})
