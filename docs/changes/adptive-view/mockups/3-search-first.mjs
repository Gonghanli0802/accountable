export const title = '3. Search first'
export const summary =
  'The search box is always open at the top. The sections sit in a floating bar at the bottom, on both.'

export const css = `
  .shell { display: block; }
  .main { padding-top: 14px; padding-bottom: 104px; }

  /* Search and initials on the first line, then the title with the page's buttons */
  .page-header { flex-wrap: wrap; gap: 14px 8px; }
  .header-tools { display: contents; }
  .header-search { order: 1; flex: 1 1 calc(100% - 52px); width: auto; border-radius: 22px; padding: 0 16px; }
  .initials-button { order: 2; }
  .page-heading { order: 3; flex: 1; }
  .page-header .actions { order: 4; }

  .rail { position: fixed; inset: auto 0 12px 0; margin: 0 auto; width: 640px; height: 60px; border-radius: 30px; flex-direction: row; justify-content: space-between; padding: 6px; gap: 2px; background: var(--popover); color: var(--ink-2); box-shadow: var(--shadow-dialog); z-index: 40; }
  .rail-mark { display: none; }
  .rail-item { flex: 1; width: auto; height: 48px; flex-direction: row; justify-content: center; gap: 8px; padding: 0; border-radius: 24px; font-size: 14px; color: var(--ink-2); }
  .rail-item.active { color: var(--on-green); }

  /* The Move button is an icon in the card's corner */
  .card { position: relative; }
  .card-name, .card-org { padding-right: 44px; }
  .mock-move { position: absolute; top: 8px; right: 8px; width: 40px; height: 40px; border-radius: 50%; background: var(--panel); box-shadow: var(--shadow); }

  /* The stage's words on the left, and the funnel on the right */
  .fn-row { display: grid; width: 100%; grid-template-columns: 172px minmax(0, 1fr); align-items: center; gap: 12px; }
  .mock-label { justify-self: start; font-size: 13px; font-weight: 600; line-height: 1.3; }
  .mock-label .num { display: block; font-size: 12px; font-weight: 500; color: var(--ink-2); }
  .fn-bar { height: 34px; min-width: 0; margin: 0 auto; padding: 0; }
  .fn-bar span { display: none; }
  .fn-gap { justify-content: flex-end; height: 24px; }

  .mock-list { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 358px; max-width: calc(100vw - 32px); border-radius: 14px; padding: 18px 10px 10px; }
  .mock-list h2, .mock-list p { padding: 0 12px; }

  /* What to do first, then how sales are going */
  .main:has(.figs) .page-header { order: 0; }
  .figs { order: 1; }
  .main:has(.figs) .dash-bottom { display: contents; }
  [aria-label='Follow-ups'] { order: 2; }
  .dash-grid { order: 4; }

  @media (max-width: 743px) {
    .page-header.record .actions .btn { width: 44px; padding: 0; gap: 0; font-size: 0; }
    .page-header.record .actions svg { width: 18px; height: 18px; }
    .page-header.record { align-items: flex-start; }
    .rail { width: auto; margin: 0 12px; inset: auto 0 10px 0; }
    .rail-item { flex-direction: column; gap: 3px; font-size: 11px; }

    /* One big figure, and three small ones under it */
    .figs { grid-template-columns: repeat(3, 1fr); padding: 16px 0 !important; row-gap: 16px; }
    .fig { padding: 0 10px 0 16px; }
    .fig:first-child { grid-column: 1 / -1; }
    .fig:first-child .v { font-size: 34px; }
    .fig:nth-child(2) { box-shadow: none; }
    .fig .v { font-size: 18px; }
    .fig .l { font-size: 12px; }
    .fig .n { font-size: 11px; margin-top: 4px; }

    [aria-label='Recent activity'] { order: 3; }
    [aria-label='Sales funnel'] { order: 4; }
    [aria-label='Revenue won'] { order: 5; }
    [aria-label^='Deals won'] { order: 6; }

    /* All eight stages as one strip of color, with their counts */
    .strip-stages { flex-wrap: nowrap; gap: 3px; }
    .strip-chip { flex: 1; padding: 0; min-height: 44px; justify-content: center; font-size: 0; gap: 0; border-radius: 8px; }
    .strip-chip b { font-size: 14px; }
    .strip-chip .dot { display: none; }
    .strip-chip.on { flex: 2.6; font-size: 13px; font-weight: 600; gap: 6px; }

    .sign-in-side { padding: 26px 24px 64px; }
    .sign-in-line { font-size: 28px; margin: 18px 0 0; }
    .sign-in-foot { display: none; }
    .sign-in-main { margin-top: -44px; background: transparent; }
  }

  @media (min-width: 744px) {
    .figs { grid-template-columns: 1.4fr 1fr 1fr 1fr; }
    .fig { padding: 0 16px; }
    .fig .v { font-size: 22px; }
    .fig:first-child .v { font-size: 34px; line-height: 1; }
    [aria-label='Recent activity'] { order: 5; }
    .dash-grid { grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); }
    .fn-row { grid-template-columns: 165px minmax(0, 1fr); }
  }
`

export function arrange() {
  const { make, icon, phone, stages } = window.mock
  for (const card of document.querySelectorAll('.card'))
    card.append(make(`<button class="mock-move" aria-label="Move">${icon('move', 17)}</button>`))
  for (const row of document.querySelectorAll('.fn-row')) {
    const [name, figures] = row.querySelectorAll('.fn-bar span')
    row.prepend(
      make(`<div class="mock-label">${name.textContent}<span class="num">${figures.textContent}</span></div>`),
    )
  }
  if (!phone) return
  document.querySelectorAll('.strip-chip').forEach((chip, i) => {
    chip.style.background = stages[i].color
    const pill = document.querySelector(`.col[data-stage="${stages[i].key}"] .pill`)
    chip.style.color = getComputedStyle(pill).color
  })
}
