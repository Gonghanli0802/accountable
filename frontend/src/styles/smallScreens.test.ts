import { describe, expect, it } from 'vitest'
import { COMPUTER_FROM, TABLET_FROM, WIDE_TABLET_FROM } from '../lib/layout'
import smallScreens from './small-screens.css?raw'
import topBar from './top-bar.css?raw'

/** The start of every block that isn't inside another one: a rule's selector or an `@media`. */
function outerBlocks(css: string): string[] {
  const starts: string[] = []
  let depth = 0
  let since = 0
  for (const [index, character] of [...css].entries()) {
    if (character === '{' && depth++ === 0) starts.push(css.slice(since, index).trim())
    if (character === '}' && --depth === 0) since = index + 1
  }
  return starts
}

const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')
/** The width a media rule stops at, if it has one. */
const stopsAt = (media: string) => Number(/^@media .*\bwidth < (\d+)px\)/.exec(media)?.[1])

describe.each([
  ['top-bar.css', topBar],
  ['small-screens.css', smallScreens],
])('%s', (_, text) => {
  const blocks = outerBlocks(withoutComments(text))

  it('has only rules that stop before the computer layout', () => {
    expect(blocks.length).toBeGreaterThan(0)
    for (const block of blocks) {
      expect(stopsAt(block), block).toBeLessThanOrEqual(COMPUTER_FROM)
      // A comma would add a second condition, which the check above doesn't look at.
      expect(block).not.toContain(',')
    }
  })

  it('changes at the same widths as useLayout', () => {
    const widths = [...text.matchAll(/(\d+)px <= width|width < (\d+)px/g)].map(([, from, upTo]) =>
      Number(from ?? upTo),
    )
    expect(widths.length).toBeGreaterThan(0)
    // 820px is only the bar's closer sections on the narrowest iPad.
    expect([TABLET_FROM, 820, WIDE_TABLET_FROM, COMPUTER_FROM]).toEqual(
      expect.arrayContaining(widths),
    )
  })
})
