import { describe, expect, it } from 'vitest'
import { luminance, STAGES, stageInk } from '../crm/stages'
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
  '--initials-ink': ['--initials-bg'],
  '--chosen-ink': ['--chosen-bg'],
  '--sign-in-ink': ['--sign-in-side'],
  '--sign-in-caption': ['--sign-in-side'],
}

describe('color tokens', () => {
  it('gives every color token a color in dark mode', () => {
    for (const name of colorTokens()) expect(token(name, 'dark'), name).toMatch(/^(#|rgba\()/)
  })

  it('only changes in dark mode tokens that exist in light mode', () => {
    expect(token('--page', 'dark')).toBe('#0f1416')
    const light = new Set(lightTokens())
    for (const name of darkTokens()) expect(light.has(name), name).toBe(true)
  })

  it('keeps the fixed colors the same in both modes', () => {
    for (const name of ['--midnight', '--white', '--rail-ink', '--green', '--rasp-fill'])
      expect(token(name, 'dark'), name).toBe(token(name, 'light'))
    for (const s of STAGES)
      expect(resolve(stageInk(s.key), 'dark'), s.name).toBe(resolve(stageInk(s.key), 'light'))
  })

  it('makes each dark layer lighter than the one under it', () => {
    // Decision 15 in docs/spec.md: rail, page, panels, cards inside panels, floating panels.
    const layers = ['--rail-bg', '--page', '--panel', '--soft', '--popover']
    for (let i = 1; i < layers.length; i++) {
      const [under, over] = [layers[i - 1], layers[i]]
      expect(luminance(token(over, 'dark')), `${over} over ${under}`).toBeGreaterThan(
        luminance(token(under, 'dark')),
      )
    }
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

  it('gives the three colors for people, the theme choice and the sign-in screen their values', () => {
    expect([token('--initials-bg', 'light'), token('--initials-ink', 'light')]).toEqual([
      '#ddf0f7',
      '#0b6383',
    ])
    expect([token('--initials-bg', 'dark'), token('--initials-ink', 'dark')]).toEqual([
      '#132f3a',
      '#4cb5da',
    ])
    expect([token('--chosen-bg', 'dark'), token('--chosen-ink', 'dark')]).toEqual([
      '#10332a',
      '#5fe5bf',
    ])
    expect(token('--chosen-track', 'dark')).toBe(token('--page', 'dark'))
    expect(token('--sign-in-side', 'light')).toBe('#073b4c')
    expect(token('--sign-in-side', 'dark')).toBe('#0a0e10')
  })

  it('gives secondary text AA contrast on the dark page', () => {
    // Light mode's secondary text on the page is 4.4:1, as it was before dark mode.
    expect(contrast(token('--ink-2', 'dark'), token('--page', 'dark'))).toBeGreaterThanOrEqual(4.5)
  })
})
