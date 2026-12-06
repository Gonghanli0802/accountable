# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle and the Raspberry contrast fix below.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.
- The toggle is a sun/moon icon button at the foot of the navigation rail, with a tooltip and an accessible label like the section items. Page headers don't change.
- The eight stage colors stay the same in both modes, so a stage is always the same color.
- The choice is remembered in this browser (local storage), with no backend or database change. It applies before the page draws, so dark mode never flashes light on load.
- Dark mode follows the brand skill: page background `#04232E`, black panels and cards, Sea Mist ink, and Sea Green and Marigold lightened (not darkened) for text.
- Panels stay black, as the brand says, even though they only just stand apart from the page. If the screenshots look muddy, the fallback is panels a little lighter than the page.
- The navigation rail stays Midnight in both modes, so in dark mode it's a little lighter than the page.
- Every color the app writes directly today (the charts, stage badge text, a few styles) moves into the tokens in this change, not only the ones dark mode needs.
- The dark colors in spec.md are a proposal: accept them, judge from the screenshots, and adjust the tokens if needed.
- Fix the Raspberry contrast in both modes, so all text meets AA: the Delete button, the "Late" badge and the Overdue count use deep Raspberry `#D62C55` with white text, and Raspberry text on the Raspberry tint becomes `#C8284E`.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
