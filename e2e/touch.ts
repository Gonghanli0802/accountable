// The phone and tablet sizes the tests use, and a finger. Playwright can only tap, so swiping and
// holding go through Chrome's own developer controls, which scroll the page as a real finger does.
import type { Locator, Page } from '@playwright/test'

type Size = { width: number; height: number }
type Point = { x: number; y: number }

export const SMALL_PHONE: Size = { width: 375, height: 667 }
export const PHONE: Size = { width: 390, height: 844 }
export const TABLET: Size = { width: 820, height: 1180 }
export const TABLET_ON_ITS_SIDE: Size = { width: 1180, height: 820 }
export const SIZES = [SMALL_PHONE, PHONE, TABLET, TABLET_ON_ITS_SIDE]
export const COMPUTER: Size = { width: 1440, height: 900 }

export const sizeName = ({ width, height }: Size) => `${width}×${height}`
export const isPhone = ({ width }: Size) => width < 744

/** For `test.use`: a phone or a tablet of this size. */
export const device = (viewport: Size) => ({ viewport, hasTouch: true, isMobile: true })
/** For `test.use`: a computer with a touch screen. */
export const touchScreen = { viewport: COMPUTER, hasTouch: true }

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** The middle of the part of the target that's on the screen: a long table runs off its foot. */
export async function centreOf(target: Locator): Promise<Point> {
  const box = await target.boundingBox()
  const screen = target.page().viewportSize()
  if (!box || !screen) throw new Error('Nothing to touch: it isn’t there')
  const middle = (start: number, length: number, limit: number) => {
    const from = Math.max(start, 0)
    const to = Math.min(start + length, limit)
    if (to <= from) throw new Error('Nothing to touch: it isn’t on the screen')
    return (from + to) / 2
  }
  return {
    x: middle(box.x, box.width, screen.width),
    y: middle(box.y, box.height, screen.height),
  }
}

/** One finger on the screen. Every move is a series of small ones, as a real finger makes. */
export async function putFingerDown(page: Page, at: Point) {
  const chrome = await page.context().newCDPSession(page)
  let now = at
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) =>
    chrome.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  await send('touchStart', [now])
  return {
    /** Keep still. A card is picked up after a quarter of a second. */
    hold: (ms = 400) => pause(ms),
    async moveTo(to: Point, { steps = 12, stepMs = 16 } = {}) {
      const from = now
      for (let step = 1; step <= steps; step += 1) {
        now = {
          x: from.x + ((to.x - from.x) * step) / steps,
          y: from.y + ((to.y - from.y) * step) / steps,
        }
        await send('touchMove', [now])
        await pause(stepMs)
      }
    },
    async lift() {
      await send('touchEnd', [])
      await chrome.detach()
    },
  }
}

/** A quick swipe that starts in the middle of the target: `x: -200` moves the finger 200px left. */
export async function swipe(page: Page, target: Locator, by: Partial<Point>) {
  const start = await centreOf(target)
  const finger = await putFingerDown(page, start)
  await finger.moveTo({ x: start.x + (by.x ?? 0), y: start.y + (by.y ?? 0) })
  await finger.lift()
}

/** Wait for a scroll, and any glide after it, to come to rest. */
export async function atRest(scroller: Locator): Promise<Point> {
  const place = () => scroller.evaluate((el) => ({ x: el.scrollLeft, y: el.scrollTop }))
  let last = await place()
  for (let stillFor = 0; stillFor < 3;) {
    await pause(80)
    const next = await place()
    stillFor = next.x === last.x && next.y === last.y ? stillFor + 1 : 0
    last = next
  }
  return last
}

/** Links inside a line of text, which the spec leaves small. */
const IN_A_LINE_OF_TEXT = '.event-meta a'
/**
 * What a finger can tap. Every other link counts, so a new one is checked without being listed
 * here: a list of the ones to check left out the "A" mark on a tablet's bar.
 */
const TAPPABLE = [
  `a:not(${IN_A_LINE_OF_TEXT})`,
  'button',
  'input:not(.visually-hidden)',
  'textarea',
  '[role="button"]',
  '[role="option"]',
  '.theme-option',
].join(', ')

/**
 * The controls in `area` that a finger could miss: under 44px high to tap. It looks for what's
 * under each point above and below the control's middle, rather than measuring what's drawn, so
 * the extra room around a small icon counts and a neighbour lying over it doesn't.
 */
export function smallTargets(area: Locator): Promise<string[]> {
  return area.evaluate((root, tappable) => {
    const LEAST = 44
    const reaches = (control: Element, x: number, y: number) => {
      const hit = document.elementFromPoint(x, y)
      if (!hit) return false
      const label = hit.closest('label')
      return control.contains(hit) || (label !== null && label.contains(control))
    }
    const heightToTap = (control: Element) => {
      control.scrollIntoView({ block: 'center', inline: 'center' })
      const box = control.getBoundingClientRect()
      const x = box.left + box.width / 2
      const middle = box.top + box.height / 2
      if (!reaches(control, x, middle)) return 0
      let above = 0
      let below = 0
      while (above < LEAST && reaches(control, x, middle - above - 1)) above += 1
      while (below < LEAST && reaches(control, x, middle + below + 1)) below += 1
      return above + below + 1
    }
    return [...root.querySelectorAll(tappable)]
      .filter((control) => control.checkVisibility() && !control.closest('[aria-hidden="true"]'))
      .map((control) => ({ control, height: heightToTap(control) }))
      .filter(({ height }) => height < LEAST)
      .map(({ control, height }) => {
        const name = control.getAttribute('aria-label') ?? control.textContent?.trim()
        return `${control.tagName.toLowerCase()} "${name}": ${height}px`
      })
  }, TAPPABLE)
}
