// Sets the window's width in a unit test. jsdom has no media queries, so without this every test
// gets the computer layout.
import { act } from '@testing-library/react'
import { afterEach } from 'vitest'

const COMPUTER = 1440
const usualMatchMedia = window.matchMedia

let width = COMPUTER
const queries = new Set<FakeQuery>()

/** Answers `(width < 744px)`, the one kind of width query the app asks. Any other doesn't match. */
class FakeQuery extends EventTarget {
  readonly media: string
  onchange = null
  private readonly limit: number
  private last: boolean

  constructor(media: string) {
    super()
    this.media = media
    this.limit = Number(media.match(/^\(width < (\d+)px\)$/)?.[1] ?? 0)
    this.last = this.matches
    queries.add(this)
  }
  get matches() {
    return width < this.limit
  }
  tell() {
    if (this.matches === this.last) return
    this.last = this.matches
    this.dispatchEvent(new Event('change'))
  }
  addListener() {}
  removeListener() {}
}

/** The window is this wide from now on, and the page hears about it as it would in a browser. */
export function setWindowWidth(next: number) {
  window.matchMedia = (media) => new FakeQuery(media) as unknown as MediaQueryList
  width = next
  act(() => queries.forEach((query) => query.tell()))
}

afterEach(() => {
  width = COMPUTER
  queries.clear()
  window.matchMedia = usualMatchMedia
})
