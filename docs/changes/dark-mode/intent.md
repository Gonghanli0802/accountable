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
- Dark mode follows mockup 3, Graphite (`mockups/3-graphite.css`, with its screenshots beside it), chosen on 7 Dec 2026 from three mockups after the first build's dark mode didn't look right. It's a neutral charcoal: page `#0F1416`, panels a step lighter than the page, light grey ink, and Sea Green, Marigold, Coral, Cerulean and Raspberry lightened (not darkened) for text. It replaces the brand skill's earlier dark surfaces (page `#04232E`, black panels), and the brand skill is updated to match.
- In dark mode the navigation rail is the darkest surface, near-black `#0A0E10`, with the same Sea Mist items and Sea Green current section as in light mode.
- Every color the app writes directly today (the charts, stage badge text, a few styles) moves into the tokens in this change, not only the ones dark mode needs.
- The dark colors in spec.md are the mockup's. Change them only to meet the contrast rules, and say so.
- Fix the Raspberry contrast in both modes, so all text meets AA: the Delete button, the "Late" badge and the Overdue count use deep Raspberry `#D62C55` with white text, and Raspberry text on the Raspberry tint becomes `#C8284E`.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
4. Dark mode in the app matches the chosen mockup's screenshots.
