import { describe, expect, it } from 'vitest'
import { STAGES, stageInk } from '../crm/stages'
import {
  contrast,
  darkTokens,
  declared,
  lightTokens,
  resolve,
  token,
  type Mode,
} from '../test/tokens'

const MODES: Mode[] = ['light', 'dark']
const isColor = (value: string) => /^(#|rgba?\(|var\(--)/.test(value)
const colorTokens = () => lightTokens().filter((name) => isColor(declared(name, 'light')!))

/** Text colors and the backgrounds they sit on, from "Colors" in docs/spec.md. Tints are status badges. */
const PAIRS: Record<string, string[]> = {
  '--ink': ['--page', '--panel', '--soft', '--popover'],
  '--ink-2': ['--panel', '--soft', '--popover'],
  '--link': ['--page', '--panel', '--soft'],
  '--rasp-dark': ['--panel', '--soft'],
  '--green-dark': ['--panel', '--soft', '--green-tint'],
  '--marigold-dark': ['--panel', '--marigold-tint'],
  '--coral-dark': ['--panel'],
  '--blue-dark': ['--blue-tint'],
  '--white': ['--rasp-fill'],
  '--rasp-on-tint': ['--rasp-tint'],
  '--inverse-ink': ['--inverse-bg'],
  '--toast-ink': ['--toast-bg'],
  '--on-green': ['--green'],
  '--rail-ink': ['--rail-bg'],
}

describe('color tokens', () => {
  it('gives every color token a color in dark mode', () => {
    for (const name of colorTokens()) expect(token(name, 'dark'), name).toMatch(/^(#|rgba\()/)
  })

  it('only changes in dark mode tokens that exist in light mode', () => {
    expect(token('--page', 'dark')).toBe('#04232e')
    const light = new Set(lightTokens())
    for (const name of darkTokens()) expect(light.has(name), name).toBe(true)
  })

  it('keeps the fixed colors the same in both modes', () => {
    for (const name of [
      '--midnight',
      '--white',
      '--rail-bg',
      '--rail-ink',
      '--green',
      '--rasp-fill',
    ])
      expect(token(name, 'dark'), name).toBe(token(name, 'light'))
    for (const s of STAGES)
      expect(resolve(stageInk(s.key), 'dark'), s.name).toBe(resolve(stageInk(s.key), 'light'))
  })

  for (const mode of MODES) {
    it(`gives text WCAG AA contrast (4.5:1) on its backgrounds in ${mode} mode`, () => {
      for (const [text, backgrounds] of Object.entries(PAIRS)) {
        for (const background of backgrounds) {
          const ratio = contrast(token(text, mode), token(background, mode))
          expect(ratio, `${text} on ${background}`).toBeGreaterThanOrEqual(4.5)
        }
      }
    })
  }

  it('gives secondary text AA contrast on the dark page', () => {
    // Light mode's secondary text on the page is 4.4:1, as it was before dark mode.
    expect(contrast(token('--ink-2', 'dark'), token('--page', 'dark'))).toBeGreaterThanOrEqual(4.5)
  })
})
