// What all three mockups share: the parts docs/specs/screen-sizes.md already settles (every table
// column with the names staying in place, one stage at a time on a phone, 44px to tap), so the
// mockups differ only in what's still to be chosen.

export const sharedCss = `
  .input, .select-trigger, .search input, .header-search input { font-size: 16px !important; }
  .btn { min-height: 44px; }
  .btn-icon { min-width: 44px; justify-content: center; }
  .search { min-height: 44px; }
  .initials-button { width: 44px; height: 44px; margin-left: 0; }
  .header-search { height: 44px; margin-right: 0; }
  .fig .v { white-space: nowrap; overflow-wrap: normal; }
  .page-header h1 { overflow-wrap: anywhere; }
  .board-wrap::-webkit-scrollbar, .table-panel::-webkit-scrollbar, .strip-stages::-webkit-scrollbar { display: none; }
  .mock-move { font: 600 13px var(--font-sans); color: var(--ink); cursor: pointer; border: 0; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
  .mock-list { background: var(--popover); color: var(--ink); box-shadow: var(--shadow-dialog); z-index: 90; }
  .mock-list h2 { font-size: 15px; font-weight: 600; margin: 0; }
  .mock-list p { margin: 2px 0 8px; font-size: 12px; color: var(--ink-2); }
  .mock-list li { display: flex; align-items: center; gap: 12px; height: 44px; padding: 0 12px; border-radius: 10px; font-size: 15px; font-weight: 500; }
  .mock-list ul { list-style: none; margin: 0; padding: 0; }
  .mock-list li i { width: 12px; height: 12px; border-radius: 50%; flex: none; }
  .mock-list li.here { background: var(--soft); color: var(--ink-2); }
  .mock-list li.here span { margin-left: auto; font-size: 12px; }
  .mock-dim { position: fixed; inset: 0; background: var(--overlay); z-index: 80; }

  /* The Name column stays in place (decision 25) */
  .table { border-collapse: separate; border-spacing: 0; }
  .table th:first-child, .table td:first-child { position: sticky; left: 0; z-index: 1; background: var(--panel); }
  .mock-swiped .table th:first-child, .mock-swiped .table td:first-child { box-shadow: 6px 0 10px -6px rgba(7, 59, 76, 0.22); }

  /* The dashboard's parts, so each mockup can put them in its own order */
  .main:has(.figs) { display: flex; flex-direction: column; }
  .main:has(.figs) > .panel, .main:has(.figs) section.panel { margin-bottom: 16px; }
  .dash-grid, .dash-stack, .dash-bottom { row-gap: 0; margin-bottom: 0; }
  [aria-label='Sales funnel'] .panel-head { flex-wrap: wrap; gap: 2px 12px; }
  .panel-head h2 { white-space: nowrap; }

  @media (max-width: 743px) {
    .shell { display: block; }
    .main { padding: 14px 16px 24px; }
    .panel:not(.table-panel) { padding: 16px; }
    .page-header { margin-bottom: 14px; }
    .page-header h1 { font-size: 24px; }
    .search { width: 100%; }
    .table th, .table td { padding: 11px 12px; }
    .table th:first-child, .table td:first-child { width: 128px; min-width: 128px; max-width: 128px; }
    .record-grid, .tasks, .field-row { grid-template-columns: minmax(0, 1fr); }
    .dash-grid, .dash-stack, .dash-bottom { display: contents; }
    .fn-foot span:last-child { display: none; }
    .search-results { width: calc(100vw - 32px); max-width: none; }

    /* One stage at a time */
    .board { grid-auto-columns: calc(100vw - 32px); gap: 32px; }
    .board-wrap { margin: 0 -16px; padding: 0 16px 8px; }
    .strip { gap: 12px; margin-bottom: 12px; }
    .strip-stages { width: 100%; }
    .strip-arrow { display: none; }
    .strip-chip { min-height: 44px; }
    .strip-sums { margin: 0; width: 100%; justify-content: space-between; }
    .strip-sums > div { text-align: left; }

    /* The sign-in screen in one column */
    .sign-in { display: flex; flex-direction: column; min-height: 100vh; }
    .sign-in-side { width: auto; }
    .sign-in-main { width: auto; padding: 0 16px 24px; }
    .sign-in-panel { width: 100%; }
  }
`

// Runs in the page, before a mockup's own arrange(). Small helpers, and the parts the app doesn't
// have yet: all eight stages in the strip, and a Move button on every card.
export function prepare({ stages }) {
  const PATHS = {
    move: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
    menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
    close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  }
  const icon = (name, size = 20) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`
  const make = (html) => {
    const box = document.createElement('div')
    box.innerHTML = html
    return box.firstElementChild
  }
  const stageList = (here) =>
    `<ul>${stages
      .map(
        (s) =>
          `<li class="${s.key === here ? 'here' : ''}"><i style="background:${s.color}"></i>${s.name}${s.key === here ? '<span>Here now</span>' : ''}</li>`,
      )
      .join('')}</ul>`
  const phone = window.innerWidth < 744
  window.mock = { icon, make, stageList, stages, phone }

  document.querySelector('.page-header')?.classList.toggle('record', !!document.querySelector('.back'))
  const strip = document.querySelector('.strip-stages')
  if (strip)
    document.querySelector('.page-header .subtitle').textContent = phone
      ? 'Swipe between stages'
      : 'Press and hold a card to drag it'
  if (strip && phone) {
    for (const s of stages.filter((stage) => !stage.open)) {
      const count = document.querySelectorAll(`.col[data-stage="${s.key}"] .card`).length
      strip.append(
        make(
          `<span class="strip-chip"><i class="dot" style="background:${s.color}"></i>${s.short}<b class="num">${count}</b></span>`,
        ),
      )
    }
  }
}
