import { prefersReducedMotion } from '../../lib/motion'

/** Chart animations are short, and off when the computer asks for reduced motion. */
export function chartAnimation() {
  return { isAnimationActive: !prefersReducedMotion(), animationDuration: 300 }
}
