/** Chart animations are short, and off when the computer asks for reduced motion. */
export function chartAnimation() {
  const reduced =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  return { isAnimationActive: !reduced, animationDuration: 300 }
}
