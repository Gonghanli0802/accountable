# Plan: dark mode

How the change in `intent.md` gets built. `docs/spec.md` on this branch already describes the result (decisions 13 to 16, "Light and dark mode", and the light and dark columns under "Colors").

The approach: every color becomes a token named for its role, with its light value in `:root` and its dark value in `:root[data-theme='dark']`, both in `tokens.css`. Dark mode is one attribute on `<html>`. Nothing in the components knows which mode is on, apart from the toggle. Charts read the tokens through `var(...)`, so they change color without re-rendering. No new dependencies are needed: React state, `localStorage` and CSS variables cover it.

## Files that change

**Tokens and styles**

- `frontend/src/styles/tokens.css`
  - Split today's tokens by role. `--ink` is currently both "the text color" and "Midnight": it's the rail's background, the text on Sea Green buttons and the active rail item, and the background of tooltips and the chosen status filter. In dark mode the text turns Sea Mist but those must not. New tokens:
    - `--midnight` and `--white`: fixed, the same in both modes.
    - `--rail-bg`, `--rail-ink` and `--rail-hover`.
    - `--on-green` (text on Sea Green) and `--green-hover` (today's `#05c492`).
    - `--inverse-bg` and `--inverse-ink` (tooltips, the chosen filter).
    - `--outline` (secondary buttons and fields, today `--mist`).
    - `--popover` (select menus, chart tooltips).
    - `--overlay` (the dialog backdrop).
    - `--ring-panel` (the ring around timeline icons, today `#fff`).
    - `--rasp-fill` (Raspberry with white text) and `--rasp-on-tint`.
    - `--toast-bg`, `--toast-border` and `--toast-ink`, with light values equal to Sonner's own defaults, so light toasts don't change.
    - `--chart-fill` (the revenue gradient's color).
    - `color-scheme`.
  - Add the `:root[data-theme='dark']` block with every dark value from the spec, `--shadow` and `--shadow-dialog` set to `none`, and `color-scheme: dark`.
- `frontend/src/styles/global.css`
  - Replace every color literal with a token. Today there are `#05c492`, the `#fff`s, the two `rgba(...)`s and the rail hover.
  - Move each `var(--ink)` / `var(--mist)` that means Midnight or an outline to its new token: the rail, the rail mark, the active item, the primary button, `.tooltip`, the chosen filter, and the outlines.
  - Make select menus and `.chart-tip` use `--popover`.
  - Add a rule that points Sonner's variables (`--normal-bg`, `--normal-border`, `--normal-text`) at the toast tokens.
  - Style the toggle at the foot of the rail.
  - Apply the Raspberry contrast fix (decision 16): `.btn-danger`, `.late-badge` and the Overdue count use `--rasp-fill`, and `.form-error` and the "biggest drop" chip use `--rasp-on-tint`.

**Charts and stage colors**

- `frontend/src/crm/dashboard/RevenueChart.tsx`, `WonLostChart.tsx`: replace the hex constants with `var(--...)` tokens: grid, ticks, axis title, cursor, line, points, the gradient stops, and the legend swatches.
- `frontend/src/crm/stages.ts`: `stageInk` keeps choosing by luminance, but returns the fixed `--midnight` / `--white` token, not a hex string. The stage colors themselves stay in `shared/stages.json`, the one place both halves of the app read stages from (spec, Stages).

**The mode itself**

- `frontend/src/lib/theme.ts` (new): the `Theme` type and the storage key `accountable-theme`. Small functions:
  - `storedTheme()`: `light` unless `dark` is stored, and `light` if storage throws.
  - `saveTheme(theme)`: ignores a storage failure.
  - `applyTheme(theme)`: sets `data-theme` on `<html>`.
  - `currentTheme()`: reads the attribute, so React starts from what the page already shows.
- `frontend/index.html`: a few lines of inline script in `<head>`. It reads `accountable-theme` and sets `data-theme="dark"` and `color-scheme: dark` on `<html>` before anything draws, so a dark page never shows light or white first (decision 13). It's inline because module scripts run too late. It repeats the key from `theme.ts`, with a comment pointing there.
- `frontend/src/components/ThemeToggle.tsx` (new): a button styled like a rail item. It shows a Lucide `Moon` with "Dark" in light mode, and `Sun` with "Light" in dark mode. Its `aria-label` and Radix tooltip read "Switch to dark mode" / "Switch to light mode". On click it calls `applyTheme` and `saveTheme`, and updates its own state.
- `frontend/src/components/Rail.tsx`: renders `ThemeToggle` at the foot of the rail.

**Tests**

- `frontend/src/lib/theme.test.ts`, `frontend/src/components/ThemeToggle.test.tsx` (new).
- `frontend/src/styles/tokens.test.ts` (new): reads `tokens.css` as text (`?raw`) and checks the contrast of every text color on its backgrounds in both modes.
- `frontend/src/components/Rail.test.tsx`, `frontend/src/crm/stages.test.ts`: updated for the toggle and the token-based `stageInk`.
- `e2e/theme.spec.ts` (new), and dark-mode passes added to the "every screen with no console errors" checks in `e2e/start.spec.ts` and `e2e/empty.spec.ts`.

**Docs**

- `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` (new).
- `docs/STATUS.md`: what was done.
- `docs/spec.md`: already updated. Fix it if the build shows something that doesn't hold.

No backend, database or API changes.

## Order of work

Each phase ends with `npm run check:quick` passing, and is committed separately, so a light-mode regression is easy to find.

**Phase 0: baseline.** Before changing anything, capture light-mode screenshots at 1440×900 with the sample data, through Playwright. Take every section, a record page of each kind, a dialog with a select menu open, a toast, a chart tooltip and an empty dashboard. Save them in the scratchpad, not the repo. They're the reference for "light mode looks exactly as it does today".

**Phase 1: tokens by role, no visible change.**
- Add the role tokens to `tokens.css`.
- Replace every literal and every misused `--ink` / `--mist` in `global.css`, the two charts and `stages.ts`.
- Light mode must be pixel-identical to Phase 0. Compare the screenshots, and look into any difference before moving on.
- Run `grep` for hex and `rgb` values under `frontend/src`. Only `tokens.css`, `shared/stages.json` (via `stages.ts`) and the tests may contain any.

**Phase 2: Raspberry contrast fix (decision 16).**
- Point `--rasp-fill` at `#D62C55` and `--rasp-on-tint` at `#C8284E`.
- Compare with Phase 0. The only differences may be the Delete button, the "Late" badges, the Overdue count, the form error box and the "biggest drop" chip.

**Phase 3: the mode switch, in light mode only.**
- Add `theme.ts`, the inline script, `ThemeToggle` and its place in the rail.
- Write `theme.test.ts` and `ThemeToggle.test.tsx`, and update `Rail.test.tsx`.
- Light mode now differs from Phase 2 only at the foot of the rail. Clicking the toggle sets `data-theme="dark"`, which does nothing visible yet.

**Phase 4: dark values.**
- Fill in the `:root[data-theme='dark']` block.
- Check every screen in Chrome in dark mode: each section, record pages, dialogs over a dimmed page, select menus, date pickers, toasts, tooltips, the funnel, both charts, empty states and "Not found".
- Fix any spot that still shows a light color. Fix it in `tokens.css` or by moving a rule onto a token, never with a `[data-theme='dark']` rule outside `tokens.css`.
- Write `tokens.test.ts`.

**Phase 5: end-to-end tests.** Write `e2e/theme.spec.ts`, and add the dark-mode passes to the existing every-screen checks. Run `npm run check`.

**Phase 6: screenshots and docs.**
- Save the four screenshots in `docs/changes/dark-mode/`, at 1440×900 with fresh sample data.
- Compare the dark ones against concern 1 in the intent: if panels look muddy, raise it with the user before changing the brand's black.
- Update `docs/STATUS.md`. `npm run check` passes.

## Risks

1. **Splitting `--ink` misses a spot.** A rule that means Midnight but keeps `var(--ink)` turns Sea Mist in dark mode. The same goes for an outline that keeps `var(--mist)`. Examples: the rail background, text on Sea Green buttons, tooltips. *Mitigation:* go through every one of the 25 uses of `--ink` and `--mist` in `global.css` in Phase 1, and do the full dark-mode screen pass in Phase 4.
2. **Light mode drifts.** Moving 185 token uses and the chart colors could change a pixel somewhere. *Mitigation:* the Phase 0 screenshots, compared after Phases 1, 2 and 3, with only the planned differences allowed.
3. **`var(...)` in Recharts' SVG attributes.** Recharts writes colors as SVG attributes (`stroke`, `fill`, `stop-color`). Chrome reads `var()` there, but if a prop is turned into something else on the way, the color is lost. *Mitigation:* check every chart element in Chrome during Phase 1. Where an attribute doesn't take `var()`, pass the color through `style` or a class in `global.css`. Never read computed colors in JavaScript, which would need a re-render on every switch.
4. **Sonner's own colors.** Sonner styles toasts with its own variables, and its light defaults aren't brand colors. *Mitigation:* the toast tokens' light values copy Sonner's defaults, so light toasts stay as they are, and the dark values come from the spec. Check a toast in both modes in Phases 1 and 4.
5. **Floating panels vanish on black.** Black select menus and chart tooltips over black dialogs and panels, with shadows off, would have no visible edge. *Mitigation:* `--popover` is the soft surface in dark mode (spec, "Floating panels"). Check it in Phase 4 with a select open inside a dialog.
6. **A flash of light or white on load.** In development, Vite injects the CSS from JavaScript, so before the app runs the page is the browser's default white. *Mitigation:* the inline script sets `color-scheme: dark` along with `data-theme`, so the browser's own canvas is dark from the first frame. No color is written outside the tokens. An end-to-end test proves the inline script works by itself.
7. **The storage key in two places.** `index.html` can't import `theme.ts`, so the key appears twice. *Mitigation:* a comment at both places, and the end-to-end reload test fails if they drift apart.
8. **Native controls.** Date pickers, selects and scrollbars ignore CSS variables. *Mitigation:* `color-scheme` in both token blocks. Check a date field in dark mode in Phase 4.
9. **Coverage.** `ThemeToggle` and `theme.ts` are new code, and must keep Vitest at 80% or more. The `try`/`catch` branches count. *Mitigation:* unit tests for the storage-failure paths.

## Proof

**Unit tests (Vitest)**

- `theme.test.ts`:
  - `storedTheme` gives `light` when nothing is stored, when something unknown is stored, and when `localStorage` throws. It gives `dark` when `dark` is stored.
  - `saveTheme` stores the choice, and doesn't throw when storage fails.
  - `applyTheme` sets and changes `data-theme` on `<html>`.
  - `currentTheme` reads it back.
- `ThemeToggle.test.tsx`:
  - In light mode it's a button named "Switch to dark mode" with the label "Dark".
  - Clicking it switches `<html>` to dark, saves `dark`, and renames the button "Switch to light mode" with the label "Light". Clicking again goes back.
  - It works from the keyboard (Enter and Space).
  - It starts in dark when the page is already dark.
- `Rail.test.tsx`: the toggle is in the rail after the five sections and is never marked current.
- `tokens.test.ts`:
  - Every token in the light block has a dark value.
  - Every text and background pair listed under "Colors" in the spec meets 4.5:1 in both modes. That covers text and secondary text on the page, panels, the soft surface and floating panels; links; Raspberry text; the lightened brand text colors; each status badge on its tint; white on `--rasp-fill`; Raspberry on its tint; and the inverse tooltip.
  - The fixed tokens (`--midnight`, `--rail-bg`, the stage ink) are the same in both modes.
- `stages.test.ts`: still checks 4.5:1 for every stage badge, through the token values `stageInk` returns.

**End-to-end tests (Playwright, in Chrome)**

- `e2e/theme.spec.ts`:
  - **The toggle works:** a fresh browser opens in light mode (`<html>` has no `data-theme="dark"`, and the page background is `#F0F4F5`). Clicking "Switch to dark mode" turns the page background to `#04232E` and panels to black, and the button becomes "Switch to light mode".
  - **The choice is remembered:** after switching to dark, a reload is still dark, and so is a new page in the same browser context. Switching back to light and reloading is light.
  - **No flash:** with dark stored, and the app's script request blocked, `<html>` already has `data-theme="dark"`. That proves the inline script sets the mode before the app runs.
  - **Everything follows:** in dark mode, a dialog, a select menu inside it, a toast after a save, and the chart grid and axis text all use their dark colors, read through `getComputedStyle`.
  - **The toggle is on every page:** each section, a record page and a "Not found" page.
  - **Nothing is lost:** switching mode with text typed in a form keeps the text.
- `e2e/start.spec.ts`, `e2e/empty.spec.ts`: the existing every-screen checks run a second time in dark mode, with the sample data and after clearing it. The shared fixture fails a test on any console error or warning.
- All existing end-to-end tests still pass in light mode, which is the default.

**By eye**

- Phase 0 to 3 screenshot comparisons in light mode, with only the planned differences.
- The four screenshots in `docs/changes/dark-mode/` (success criterion 3).
- `npm run check` passes (success criterion 1).
