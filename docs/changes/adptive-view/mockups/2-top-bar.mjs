export const title = '2. Top bar'
export const summary =
  'A dark bar across the top. An iPhone opens the sections from a menu, and an iPad spells them out.'

export const css = `
  .shell { display: block; }
  .main { padding-top: 20px; }
  .mock-move { width: 100%; height: 40px; margin-top: 10px; border-radius: 8px; background: var(--panel); box-shadow: var(--shadow); }
  .mock-list { position: fixed; width: 300px; border-radius: 12px; padding: 14px 8px 8px; }
  .mock-list h2, .mock-list p { padding: 0 12px; }

  /* The stage's name and figures on two lines inside its bar, so it's still a funnel */
  .fn-bar { flex-direction: column; justify-content: center; align-items: center; height: 46px; gap: 1px; min-width: 0; }
  .fn-bar .num { font-size: 12px; font-weight: 500; }

  @media (max-width: 743px) {
    .rail { display: none; }
    .mock-top { position: sticky; top: 0; z-index: 40; height: 56px; display: flex; align-items: center; gap: 4px; padding: 0 10px 0 6px; background: var(--rail-bg); color: var(--rail-ink); }
    .mock-top button { width: 44px; height: 44px; border: 0; background: none; color: inherit; display: grid; place-items: center; }
    .mock-top b { color: var(--white); font-size: 16px; font-weight: 600; }
    .mock-top .mock-search { margin-left: auto; }
    .mock-top .mock-who { width: 36px; height: 36px; border-radius: 50%; background: var(--initials-bg); color: var(--initials-ink); font: 600 13px var(--font-sans); }
    .header-search, .initials-button { display: none; }
    .page-header { gap: 12px; }
    .page-heading { flex: 1; }
    .page-header.record { flex-wrap: wrap; }
    .page-header.record .page-heading { flex: none; width: 100%; }
    .page-header.record .header-tools, .page-header.record .actions { width: 100%; }
    .page-header.record .actions .btn { flex: 1; }

    /* Four figures, one to a line */
    .figs { grid-template-columns: 1fr; padding: 4px 16px !important; }
    .fig { padding: 12px 0; display: grid; grid-template-columns: 1fr auto; column-gap: 12px; }
    .fig + .fig { box-shadow: 0 -1px 0 var(--line); }
    .fig .l { grid-area: 1 / 1; font-size: 14px; color: var(--ink); align-self: end; }
    .fig .n { grid-area: 2 / 1; margin: 0; font-size: 12px; }
    .fig .v { grid-area: 1 / 2; margin: 0; font-size: 22px; text-align: right; }
    .fig .u { grid-area: 2 / 2; text-align: right; }

    /* All eight stages at once, four to a row */
    .strip-stages { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
    .strip-chip { display: grid; grid-template-columns: auto 1fr; gap: 2px 5px; padding: 6px 8px; font-size: 11px; align-content: center; }
    .strip-chip b { grid-column: 1 / -1; font-size: 14px; }
    .strip-chip.on { background: var(--inverse-bg); color: var(--inverse-ink); }

    .mock-drawer { position: fixed; inset: 0 auto 0 0; width: 280px; z-index: 90; background: var(--rail-bg); color: var(--rail-ink); padding: 6px 12px; }
    .mock-drawer header { display: flex; align-items: center; height: 44px; gap: 4px; color: var(--white); font-size: 16px; font-weight: 600; margin: 0 0 14px -6px; }
    .mock-drawer header span { width: 44px; height: 44px; display: grid; place-items: center; color: var(--rail-ink); }
    .mock-drawer a { display: flex; align-items: center; gap: 14px; height: 52px; padding: 0 16px; border-radius: 12px; font-size: 16px; font-weight: 500; color: var(--rail-ink); }
    .mock-drawer a.active { background: var(--green); color: var(--on-green); font-weight: 600; }

    .sign-in { background: var(--rail-bg); }
    .sign-in-side { padding: 28px 24px 20px; }
    .sign-in-line, .sign-in-foot { display: none; }
    .sign-in-main { background: transparent; }
    .sign-in-local, .sign-in-local b { color: var(--rail-ink); }
  }

  @media (min-width: 744px) {
    .rail { height: 64px; width: 100%; flex-direction: row; padding: 0 24px; gap: 4px; z-index: 40; }
    .rail-mark { margin: 0 14px 0 0; }
    .rail-item { width: auto; height: 44px; flex-direction: row; padding: 0 13px; gap: 8px; font-size: 14px; }
    .header-search, .initials-button { position: absolute; top: 10px; z-index: 41; }
    .initials-button { right: 24px; }
    .header-search { right: 80px; width: 44px; padding: 0; justify-content: center; background: transparent; box-shadow: none; color: var(--rail-ink); }
    .header-search svg { width: 20px; height: 20px; }
    .header-search input { display: none; }
    .fig { padding: 0 20px; }
    .fig .v { font-size: 27px; }
    .dash-grid { grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); }
    .fn-gap { height: 26px; }
  }
  @media (min-width: 1100px) {
    .header-search { width: 280px; padding: 0 12px; justify-content: flex-start; background: var(--panel); color: var(--ink-2); }
    .header-search svg { width: 16px; height: 16px; }
    .header-search input { display: block; }
  }
  @media (min-width: 744px) and (max-width: 1099px) {
    .dash-bottom { grid-template-columns: minmax(0, 1fr); gap: 0; }
  }

  /* After tapping the search icon: the box takes the whole bar, with a cross to close it */
  @media (max-width: 1099px) {
    .mock-searching .header-search { position: fixed; display: flex; top: 6px; left: 10px; right: 58px; width: auto; padding: 0 12px; justify-content: flex-start; background: var(--panel); color: var(--ink-2); z-index: 60; }
    .mock-searching .header-search input { display: block; }
    .mock-searching .initials-button { display: none; }
    .mock-searching .mock-top > *, .mock-searching .rail > * { visibility: hidden; }
    .mock-close { position: fixed; top: 6px; right: 8px; width: 44px; height: 44px; display: grid; place-items: center; border: 0; background: none; color: var(--rail-ink); z-index: 61; }
  }
  @media (min-width: 744px) and (max-width: 1099px) {
    .mock-searching .header-search { top: 10px; left: 24px; right: 76px; }
    .mock-close { top: 10px; right: 20px; }
  }
`

export function arrange({ page }) {
  const { make, icon, phone } = window.mock
  for (const card of document.querySelectorAll('.card'))
    card.append(make(`<button class="mock-move">${icon('move', 14)}Move</button>`))
  // From 65% of the panel, the shortest bar that still holds "Procurement & Contracting".
  for (const bar of document.querySelectorAll('.fn-bar'))
    bar.style.width = `${65 + ((parseFloat(bar.style.width) - 40) / 60) * 35}%`
  if (page === 'search') {
    document.body.classList.add('mock-searching')
    document.body.append(make(`<button class="mock-close">${icon('close', 22)}</button>`))
  }
  if (!phone || !document.querySelector('.shell')) return
  document
    .querySelector('.shell')
    .prepend(
      make(
        `<div class="mock-top"><button>${icon('menu', 22)}</button><b>Accountable</b><button class="mock-search">${icon('search')}</button><button class="mock-who">NH</button></div>`,
      ),
    )
  if (page !== 'extra') return
  const links = [...document.querySelectorAll('.rail-item')]
    .map(
      (a) =>
        `<a class="${a.classList.contains('active') ? 'active' : ''}">${a.querySelector('svg').outerHTML}${a.getAttribute('aria-label')}</a>`,
    )
    .join('')
  document.body.append(
    make('<div class="mock-dim"></div>'),
    make(
      `<div class="mock-drawer"><header><span>${icon('close', 22)}</span>Accountable</header>${links}</div>`,
    ),
  )
}
