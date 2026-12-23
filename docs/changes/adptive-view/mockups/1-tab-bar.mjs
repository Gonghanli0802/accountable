export const title = '1. Tab bar'
export const summary =
  "Today's rail lies along the bottom of an iPhone, and stays on the left of an iPad."

export const css = `
  /* Title, then the search, the page's buttons and your initials as one row of 44px squares */
  .page-header { flex-wrap: wrap; gap: 0 8px; }
  .page-heading, .header-tools { display: contents; }
  .page-header h1 { flex: 1; order: 1; }
  .header-search { order: 2; }
  .page-header .actions { order: 3; }
  .initials-button { order: 4; }
  .page-header .subtitle { order: 5; width: 100%; }
  .page-header .page-meta { order: 6; width: 100%; }
  .page-header.record .back { order: 1; flex: 1; margin: 0; font-size: 15px; }
  .page-header.record h1 { order: 5; flex: none; width: 100%; margin-top: 6px; }

  .mock-move { height: 32px; padding: 0 12px; margin-left: auto; border-radius: 8px; background: var(--panel); box-shadow: inset 0 0 0 1px var(--outline); }

  @media (max-width: 743px) {
    .main { padding-bottom: 88px; }
    .rail { position: fixed; inset: auto 0 0 0; height: 64px; flex-direction: row; justify-content: space-around; padding: 5px 8px; gap: 2px; z-index: 40; }
    .rail-mark { display: none; }
    .rail-item { flex: 1; max-width: 74px; padding: 8px 0 6px; gap: 4px; }

    .header-search { width: 44px; padding: 0; justify-content: center; border-radius: 10px; }
    .header-search svg { width: 20px; height: 20px; color: var(--ink); }
    .header-search input { display: none; }
    .page-header .actions .btn { width: 44px; padding: 0; gap: 0; font-size: 0; }
    .page-header .actions svg { width: 20px; height: 20px; }
    .mock-searching .header-search { position: absolute; left: 16px; right: 16px; top: 14px; width: auto; padding: 0 12px; justify-content: flex-start; z-index: 60; }
    .mock-searching .header-search input { display: block; }
    .mock-searching .page-header .subtitle { visibility: hidden; }

    /* Four figures, two by two */
    .figs { grid-template-columns: 1fr 1fr; padding: 16px 0 !important; row-gap: 18px; }
    .fig { padding: 0 16px; }
    .fig .v { font-size: 24px; }
    .fig .n { font-size: 12px; margin-top: 4px; }
    .fig:nth-child(3) { box-shadow: none; }

    /* What to do comes straight after the figures */
    .figs { order: 1; }
    .page-header { order: 0; }
    [aria-label='Follow-ups'] { order: 2; }
    [aria-label='Sales funnel'] { order: 3; }
    [aria-label='Revenue won'] { order: 4; }
    [aria-label^='Deals won'] { order: 5; }
    [aria-label='Recent activity'] { order: 6; }

    /* Each stage's words on a line of their own, above its bar */
    .fn-row { display: block; width: 100%; }
    .mock-label { display: flex; justify-self: stretch; justify-content: space-between; font-size: 13px; font-weight: 600; margin-bottom: 5px; }
    .fn-bar { height: 16px; min-width: 0; margin: 0 auto; border-radius: 6px; }
    .fn-bar span { display: none; }
    .fn-gap { height: 30px; }

    /* Stages in a row you swipe */
    .strip-stages { flex-wrap: nowrap; overflow-x: auto; margin: 0 -16px; padding: 0 16px 2px; width: auto; max-width: 100vw; }
    .strip-chip.on { background: var(--inverse-bg); color: var(--inverse-ink); }

    .mock-list { position: fixed; inset: auto 0 0 0; border-radius: 20px 20px 0 0; padding: 18px 12px 14px; }
    .mock-list h2, .mock-list p { padding: 0 12px; }

    .sign-in-side { background: transparent; padding: 28px 16px 20px; }
    .sign-in-word { color: var(--ink); }
    .sign-in-line, .sign-in-foot { display: none; }
  }

  @media (min-width: 744px) {
    .header-search { width: 230px; }
    .fig { padding: 0 18px; }
    .fig .v { font-size: 25px; }
    .mock-list { position: fixed; width: 300px; border-radius: 12px; padding: 14px 8px 8px; }
    .mock-list h2, .mock-list p { padding: 0 12px; }
  }
  @media (min-width: 744px) and (max-width: 1100px) {
    .dash-grid, .dash-bottom { grid-template-columns: minmax(0, 1fr); gap: 0; }
    .dash-stack { grid-template-columns: 1fr 1fr; }
  }
  @media (min-width: 1101px) {
    .fn-bar { min-width: 350px; }
    .dash-grid { grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); }
    .dash-bottom { grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); }
  }
`

export function arrange() {
  const { make, icon, phone } = window.mock
  for (const who of document.querySelectorAll('.card .card-who'))
    who.append(make(`<button class="mock-move">${icon('move', 14)}Move</button>`))
  if (!phone) return
  for (const row of document.querySelectorAll('.fn-row')) {
    const [name, figures] = row.querySelectorAll('.fn-bar span')
    row.prepend(
      make(`<div class="mock-label"><span>${name.textContent}</span><span class="num">${figures.textContent}</span></div>`),
    )
  }
}
