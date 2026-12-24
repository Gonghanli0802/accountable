import { Search, X } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useRoomForSearch } from '../../lib/layout'
import { HeaderSearch, SEARCH_LABEL } from './HeaderSearch'
import { useSearchText } from './searchText'

/**
 * The search on the bar across the top of a phone or a tablet. Where there's room the box is
 * always there. Where there isn't, it's an icon that opens the box across the whole bar.
 */
export function BarSearch() {
  const alwaysOpen = useRoomForSearch()
  const { text, setText } = useSearchText()
  const [opened, setOpened] = useState(false)
  const area = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const icon = useRef<HTMLButtonElement>(null)
  // Text typed in a wider window keeps the box open in a narrower one, so it stays in view.
  const covering = !alwaysOpen && (opened || text !== '')

  function open() {
    // An iPhone only brings up its keyboard for a box that gets the focus during the tap itself.
    flushSync(() => setOpened(true))
    input.current?.focus()
  }

  function close() {
    setOpened(false)
    setText('')
  }

  function closeToIcon() {
    flushSync(close)
    icon.current?.focus()
  }

  const onTap = useEffectEvent((target: Element) => {
    if (!area.current?.contains(target) && !target.closest('.search-results')) close()
  })
  useEffect(() => {
    if (!covering) return
    // A click, not a touch, so that swiping the page leaves the box alone. It's caught on the way
    // down, so the tap that opened the box isn't taken for one elsewhere.
    const listen = (event: MouseEvent) => onTap(event.target as Element)
    document.addEventListener('click', listen, { capture: true })
    return () => document.removeEventListener('click', listen, { capture: true })
  }, [covering])

  if (!alwaysOpen && !covering)
    return (
      <button
        ref={icon}
        type="button"
        className="bar-button"
        aria-label={SEARCH_LABEL}
        onClick={open}
      >
        <Search size={20} aria-hidden="true" />
      </button>
    )
  return (
    <div ref={area} className={covering ? 'bar-search covering' : 'bar-search'}>
      <HeaderSearch
        inputRef={input}
        // Emptying the box while typing in it doesn't close it.
        onType={() => setOpened(!alwaysOpen)}
        onLeave={alwaysOpen ? undefined : closeToIcon}
        onOpenResult={() => setOpened(false)}
      />
      {covering && (
        <button
          type="button"
          className="bar-button"
          aria-label="Close search"
          onClick={closeToIcon}
        >
          <X size={22} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
