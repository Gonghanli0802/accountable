# Plan: dark mode, Graphite

How the redesign in `intent.md` gets built. The first build of dark mode followed an earlier version of this plan (commit `5ae8086`, "Build: plan.md"): the toggle, the stored choice, the inline script, the tokens by role, the Raspberry fix and their tests are built and stay. Its dark colors, the brand's teal page and black panels, didn't look right, so three mockups were made and the user chose mockup 3, Graphite (`mockups/3-graphite.css`). `docs/spec.md` on this branch already describes the result (decisions 14 and 15, "Chosen mockup", "Layout" and the dark column under "Colors").

The approach: every color is already a token, and nothing outside `tokens.css` knows which mode is on, so the redesign is new values in the `:root[data-theme='dark']` block, the same values the mockup loaded into the running app. No component, chart, style or backend code changes, and no new dependencies.

## Files that change

**Tokens**

- `frontend/src/styles/tokens.css`, the dark block only. The light block stays exactly as it is.
  - Surfaces: `--page` `#0f1416`, `--panel` `#171e21`, `--soft` `#1e272b`, `--popover` `#232d31` (its own color now, a step above the soft surface, rather than `var(--soft)`), `--line` `#263236`, `--outline` `#3a474c`, `--overlay` `rgba(0, 0, 0, 0.65)`.
  - Ink: `--ink` `#dce3e5`, `--ink-2` `#98a6ab`.
  - The rail: `--rail-bg` `#0a0e10` and `--rail-hover` `rgba(220, 227, 229, 0.06)` join the dark block. `--rail-ink` stays Sea Mist. The comment "The navigation rail stays Midnight in both modes" in the light block changes to say the rail's background is the one rail color that changes.
  - Tints: `--green-tint` `#10332a`, `--marigold-tint` `#352c15`, `--blue-tint` `#132f3a`, `--rasp-tint` `#3b1a22`.
  - Short messages: `--toast-bg` `var(--popover)`. `--toast-border` (`var(--line)`) and `--toast-ink` (`var(--ink)`) are already right.
  - Shadows: `--shadow` `0 1px 2px rgba(0, 0, 0, 0.4)` and `--shadow-dialog` `0 12px 40px rgba(0, 0, 0, 0.6)` in place of `none`. The comment "No shadows: panels are darker than the page" goes.
  - Unchanged from today's dark block: the lightened brand text colors (`--green-dark`, `--marigold-dark`, `--coral-dark`, `--blue`, `--blue-dark`, `--link`, `--rasp-dark`, `--rasp-on-tint`), the inverse tooltip (`--inverse-bg`, `--inverse-ink`), `--chart-fill` and `color-scheme`.
  - The comments that name contrast ratios "on black" are updated to the new surfaces, and the block's heading comment points at the chosen mockup as well as decisions 14 and 15.

**Tests**

- `frontend/src/styles/tokens.test.ts`:
  - The dark page check expects `#0f1416`.
  - `--rail-bg` leaves the list of colors that stay the same in both modes. `--rail-ink` stays on it.
  - A new test for decision 15: in dark mode each layer is lighter than the one under it, rail, page, panel, soft surface, floating panel.
  - The separate test for secondary text on the dark page stays as it is. `--ink-2` on `--page` can't join the pairs checked in both modes, because light mode's is 4.4:1, a known gap (see `docs/STATUS.md`).
- `e2e/theme.spec.ts`: the expected colors become the Graphite ones. `BLACK` becomes `DARK_PANEL` (`rgb(23, 30, 33)`), a new `DARK_POPOVER` (`rgb(35, 45, 49)`) is what select menus and short messages now use, and `DARK_PAGE`, `DARK_LINE`, `DARK_SECONDARY` and `DARK_INK` take their new values. A new check that the rail is near-black in dark mode and Midnight in light mode.

**Docs**

- `docs/changes/dark-mode/dashboard-dark.png`, `pipeline-dark.png`: taken again. The light ones are taken again too, and must come out identical.
- `.claude/skills/brand/SKILL.md`: already updated in Design, with the user's agreement. Its dark surfaces are Graphite's and its ink on dark backgrounds is `#DCE3E5`, so the next piece of UI work doesn't bring the teal page and black panels back.
- `docs/STATUS.md`: what was done.
- `docs/spec.md`: already updated. Fix it if the build shows something that doesn't hold.

No backend, database or API changes.

## Order of work

Each phase ends with `npm run check:quick` passing. The user commits.

**Phase 0: baseline.**
- Capture light-mode screenshots at 1440×900 with the sample data, through Playwright, saved in the scratchpad: every section, a record page of each kind, a dialog with a select menu open, a toast, a chart tooltip and an empty dashboard. They're the reference for "light mode doesn't change".
- The mockup's screenshots, `mockups/3-graphite-dashboard.png` and `3-graphite-pipeline.png`, are the reference for dark mode.

**Phase 1: the Graphite tokens.**
- Put the values above into the dark block of `tokens.css`, and update its comments.
- Update `tokens.test.ts` as above. The contrast tests must pass on the new values without lowering any threshold. If a pair fails, adjust the token, note it, and tell the user, since the intent allows changes only to meet the contrast rules.
- Light mode is pixel-identical to Phase 0.

**Phase 2: every screen in dark mode.**
- Take the dashboard (full page) and the pipeline in dark mode, the same way as the mockup's screenshots, and compare. The only differences may be text that depends on the time: the greeting and "2 hours ago".
- Go through every screen in Chrome in dark mode: each section, record pages, dialogs over the dimmed page, a select menu inside a dialog, a date picker, toasts, tooltips, the chosen status filter, the funnel and both charts with their tooltips, empty states after `npm run clear`, and "Not found". The mockup showed only the dashboard and the pipeline, so this is where the rest gets judged.
- Fix any spot that looks wrong in `tokens.css`, never with a `[data-theme='dark']` rule outside it. If the fix changes a color the spec names, update the spec too.

**Phase 3: end-to-end tests.** Update `e2e/theme.spec.ts` as above. Run `npm run check`.

**Phase 4: screenshots and docs.**
- Take the four screenshots again in `docs/changes/dark-mode/`, at 1440×900 with fresh sample data.
- Update `docs/STATUS.md`. `npm run check` passes.

## Risks

1. **Values tuned for black.** Some of today's dark values were picked to sit on black, so they may look off on grey panels, even though they still pass the contrast checks: the inverse tooltip (Sea Mist with black text), the chosen status filter, the lightened brand text, and the "biggest drop" chip. *Mitigation:* the full screen pass in Phase 2. The mockup covered only two screens.
2. **Contrast on the lighter surfaces.** Lighter panels leave less room for text: secondary text is 5.6:1 on floating panels and Raspberry text 5.1:1, against 7.9:1 and 7.6:1 on black. The darkest stage pill stands out from a panel at 3.1:1 rather than 3.8:1, still above the 3:1 a shape needs. *Mitigation:* `tokens.test.ts` checks every text pair in both modes. Anything that fails is adjusted in the token and reported.
3. **Shadows come back.** Black shadows on popovers over dialogs, and on panels, were turned off in the first build. A select menu inside a dialog could look heavy or lose its edge. *Mitigation:* check it in Phase 2. The floating panel color is a step lighter than a dialog, so its edge doesn't depend on the shadow.
4. **The brand and the product disagree.** Until this change, the brand skill named the teal page, black panels and Sea Mist ink, and the next piece of UI work would have followed it. *Mitigation:* the brand skill was updated in Design, with the user's agreement, so it and the spec now name the same dark surfaces.
5. **Ink moves off Sea Mist.** The mockup's text is `#DCE3E5`, a little lighter than Sea Mist `#CDD8DB`, while the rail keeps Sea Mist. *Mitigation:* none needed for contrast (13.0:1 on panels). It's what the user chose from the screenshots, and it's named in the spec.
6. **The comparison with the mockup isn't pixel-exact.** The greeting and the relative dates depend on the time the screenshots are taken. *Mitigation:* compare by eye side by side, and look into any difference that isn't time-dependent text.
7. **Tests that encoded the old design.** `tokens.test.ts` lists the rail as a color that never changes, and `theme.spec.ts` expects black panels. *Mitigation:* replace each with a check of the new rule (the dark layers in order, the rail near-black in dark mode), not just delete it.

## Proof

**Unit tests (Vitest)**

- `tokens.test.ts`:
  - Every color token has a dark value, and dark mode only changes tokens that exist in light mode.
  - The dark page is `#0f1416`.
  - The fixed colors are the same in both modes: `--midnight`, `--white`, `--rail-ink`, `--green`, `--rasp-fill` and every stage's badge text.
  - **New:** in dark mode, rail, page, panel, soft surface and floating panel each get lighter, in that order.
  - Every text and background pair under "Colors" meets 4.5:1 in both modes, and secondary text meets it on the dark page.
- `stages.test.ts`, `theme.test.ts`, `ThemeToggle.test.tsx`, `Rail.test.tsx`: unchanged, and still pass.

**End-to-end tests (Playwright, in Chrome)**

- `e2e/theme.spec.ts`:
  - **The toggle works:** light mode's page is `#F0F4F5`. In dark mode the page is `#0F1416`, panels are `#171E21`, and the rail is `#0A0E10`. Back in light mode the rail is Midnight again.
  - **Everything follows:** in dark mode, a dialog is `#171E21`, a select menu inside it `#232D31`, a toast `#232D31` with `#DCE3E5` text, and the revenue chart's grid lines `#263236` and axis text `#98A6AB`.
  - The rest (the choice remembered after a reload, no flash, the toggle on every page, typed text kept) is unchanged and still passes.
- `e2e/start.spec.ts`, `e2e/empty.spec.ts`: the every-screen checks in dark mode still pass, with no console errors.

**By eye**

- Light mode pixel-identical to Phase 0.
- Dark mode next to the mockup's screenshots, differing only in time-dependent text (success criterion 4).
- The four screenshots in `docs/changes/dark-mode/` (success criterion 3).
- `npm run check` passes (success criterion 1).
