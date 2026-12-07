/** The stages, from shared/stages.json, the one place both halves of the app read them. */
import stagesJson from '../../../shared/stages.json'
import type { StageKey } from './types'

export type Stage = {
  key: StageKey
  name: string
  short: string
  probability: number
  open: boolean
  color: string
}

export const STAGES = stagesJson as Stage[]
export const STAGE_KEYS = STAGES.map((stage) => stage.key)
export const OPEN_STAGES = STAGES.filter((stage) => stage.open).map((stage) => stage.key)

const byKey = new Map(STAGES.map((stage) => [stage.key, stage]))

export function stage(key: StageKey): Stage {
  return byKey.get(key)!
}

export const stageName = (key: StageKey) => stage(key).name
export const usualProbability = (key: StageKey) => stage(key).probability
export const isOpen = (key: StageKey) => stage(key).open
export const stageIndex = (key: StageKey) => STAGE_KEYS.indexOf(key)

// Tokens that stay the same in both modes, like the stage colors they sit on.
const MIDNIGHT = 'var(--midnight)'
const WHITE = 'var(--white)'

export function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

/** The text color on a stage's badge, as a token: Midnight on the light colors, white on the dark ones. */
export function stageInk(key: StageKey): string {
  return luminance(stage(key).color) < 0.3 ? WHITE : MIDNIGHT
}
