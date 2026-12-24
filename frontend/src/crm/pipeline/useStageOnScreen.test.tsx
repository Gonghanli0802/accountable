import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setWindowWidth } from '../../test/layout'
import { renderWithProviders } from '../../test/render'
import { STAGE_KEYS } from '../stages'
import { useStageOnScreen } from './useStageOnScreen'

const WIDTH = 390

function Board() {
  const { stage, boardRef, onScroll, showStage } = useStageOnScreen()
  return (
    <>
      <p data-testid="stage">{stage}</p>
      <button type="button" onClick={() => showStage('won')}>
        Go to Won
      </button>
      <div data-testid="board" ref={boardRef} onScroll={onScroll}>
        {STAGE_KEYS.map((key) => (
          <section key={key} data-stage={key} />
        ))}
      </div>
    </>
  )
}

const board = () => screen.getByTestId('board')
const stage = () => screen.getByTestId('stage')
const swipeTo = (left: number) => fireEvent.scroll(board(), { target: { scrollLeft: left } })

function renderBoard() {
  return renderWithProviders(<Board />, {
    route: '/pipeline',
    path: '/pipeline',
    routes: [{ path: '/deals/:id', element: <p>Deal page</p> }],
  })
}

beforeEach(() => {
  vi.restoreAllMocks()
  // jsdom lays nothing out.
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(WIDTH)
  setWindowWidth(WIDTH)
})

describe('useStageOnScreen', () => {
  it('starts at Intro Call, and follows the swipe to the nearest stage', () => {
    renderBoard()
    expect(stage()).toHaveTextContent('intro_call')
    swipeTo(WIDTH * 0.4)
    expect(stage()).toHaveTextContent('intro_call')
    swipeTo(WIDTH * 0.6)
    expect(stage()).toHaveTextContent('follow_up_intro_call')
    swipeTo(WIDTH * 7)
    expect(stage()).toHaveTextContent('lost')
  })

  it('goes to the stage asked for', async () => {
    const { user } = renderBoard()
    const scrollTo = vi.fn()
    board().scrollTo = scrollTo
    await user.click(screen.getByRole('button', { name: 'Go to Won' }))
    expect(scrollTo).toHaveBeenCalledWith({ left: WIDTH * 6, behavior: 'smooth' })
  })

  it('keeps the stage while the phone is on its side, whatever the board shows there', () => {
    renderBoard()
    swipeTo(WIDTH * 2)
    setWindowWidth(844)
    swipeTo(30)
    expect(stage()).toHaveTextContent('demo')
    setWindowWidth(WIDTH)
    expect(stage()).toHaveTextContent('demo')
    expect(board().scrollLeft).toBe(WIDTH * 2)
  })

  it('isn’t changed by the scroll that comes with a new width, before the layout changes', () => {
    renderBoard()
    swipeTo(WIDTH * 7)
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(844)
    swipeTo(1536)
    expect(stage()).toHaveTextContent('lost')
  })

  it('returns to it on Back, and starts at Intro Call on a fresh visit', async () => {
    const { router } = renderBoard()
    swipeTo(WIDTH * 3)
    await router.navigate('/deals/3')
    expect(await screen.findByText('Deal page')).toBeInTheDocument()
    await router.navigate(-1)
    expect(await screen.findByTestId('stage')).toHaveTextContent('pilot_planning_pricing')
    expect(board().scrollLeft).toBe(WIDTH * 3)

    await router.navigate('/deals/3')
    await screen.findByText('Deal page')
    await router.navigate('/pipeline')
    expect(await screen.findByTestId('stage')).toHaveTextContent('intro_call')
  })

  it('goes up to a short stage that would be out of sight above', () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {})
    renderBoard()
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(16, -600, 358, 300),
    )
    swipeTo(WIDTH)
    expect(scrollBy).toHaveBeenCalledWith(0, -600)
  })
})
