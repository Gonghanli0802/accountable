// Reads the color tokens from tokens.css, so tests can check the values a mode really uses.
import { luminance } from '../crm/stages'
import css from '../styles/tokens.css?raw'

export type Mode = 'light' | 'dark'

const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '')

function declarations(selector: RegExp): Map<string, string> {
  const block = withoutComments.match(selector)?.[1] ?? ''
  const pairs = [...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)]
  return new Map(pairs.map(([, name, value]) => [name, value.trim()]))
}

const LIGHT = declarations(/:root\s*\{([^}]*)\}/)
const DARK = declarations(/:root\[data-theme='dark'\]\s*\{([^}]*)\}/)

export const lightTokens = () => [...LIGHT.keys()]
export const darkTokens = () => [...DARK.keys()]

/** A token's value as written in a mode's block: dark falls back to light, as the cascade does. */
export function declared(name: string, mode: Mode): string | undefined {
  return (mode === 'dark' ? DARK.get(name) : undefined) ?? LIGHT.get(name)
}

/** A color as the browser would see it in a mode: `var(--x)` is followed to its value. */
export function resolve(value: string, mode: Mode): string {
  const reference = value.match(/^var\((--[\w-]+)\)$/)
  if (!reference) return value.toLowerCase()
  const next = declared(reference[1], mode)
  if (next === undefined) throw new Error(`No token ${reference[1]}`)
  return resolve(next, mode)
}

export const token = (name: string, mode: Mode) => resolve(`var(${name})`, mode)

/** The WCAG contrast ratio between two `#rrggbb` colors. */
export function contrast(a: string, b: string): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (light + 0.05) / (dark + 0.05)
}
