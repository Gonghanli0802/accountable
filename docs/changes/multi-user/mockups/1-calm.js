// Mockup 1, Calm: a quiet row on the page background above each page's title, with a
// white search box on the left and your initials on the right. No bar, no outline.
// The sign-in screen is one white panel in the middle of the page.
window.MOCK = {
  name: 'Calm',
  css: `
    .theme-toggle { display: none !important; }
    .mk-top { position: relative; display: flex; align-items: center; gap: 12px; margin: -6px 0 22px; }
    .mk-search { position: relative; display: flex; align-items: center; gap: 9px; width: 400px; height: 40px;
      padding: 0 14px; background: var(--panel); border-radius: var(--radius-control); box-shadow: var(--shadow);
      color: var(--ink-2); font-size: 14px; }
    .mk-search svg { flex: none; }
    .mk-search.mk-focus { box-shadow: var(--focus), var(--shadow); color: var(--ink); }
    .mk-caret { width: 1px; height: 18px; background: var(--ink); margin-left: -8px; }
    .mk-avatar { margin-left: auto; width: 38px; height: 38px; border-radius: 50%; border: 0;
      background: var(--inverse-bg); color: var(--inverse-ink); font: 600 13px var(--font-sans);
      letter-spacing: 0.03em; display: grid; place-items: center; }
    .mk-avatar.open { box-shadow: var(--focus); }
    .mk-pop { position: absolute; z-index: 50; background: var(--popover); border-radius: 12px;
      box-shadow: var(--shadow-dialog); padding: 6px; color: var(--ink); }
    .mk-results { top: 48px; left: 0; width: 460px; padding: 8px; }
    .mk-group + .mk-group { margin-top: 4px; }
    .mk-group-head { font-size: 12px; font-weight: 500; color: var(--ink-2); padding: 8px 10px 4px; }
    .mk-result { padding: 8px 10px; border-radius: 8px; }
    .mk-result.active { background: var(--soft); }
    .mk-r-name { font-size: 14px; font-weight: 500; }
    .mk-r-line { font-size: 12px; color: var(--ink-2); margin-top: 2px; }
    .mk-menu { top: 48px; right: 0; width: 250px; }
    .mk-menu-head { padding: 10px 10px 8px; }
    .mk-menu-name { font-weight: 600; font-size: 14px; }
    .mk-menu-email { font-size: 12px; color: var(--ink-2); margin-top: 1px; }
    .mk-sep { height: 1px; background: var(--line); margin: 6px 4px; }
    .mk-caption { font-size: 12px; font-weight: 500; color: var(--ink-2); padding: 6px 10px 2px; }
    .mk-item { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 8px; font-size: 14px; }
    .mk-item.hover { background: var(--soft); }
    .mk-tick { margin-left: auto; color: var(--green-dark); display: flex; }
    .mk-added { font-size: 12px; color: var(--ink-2); margin-top: 6px; }
    .mk-added b { font-weight: 600; color: var(--ink); }
    .mk-by { color: var(--ink-2); }
    .mk-signin { position: fixed; inset: 0; z-index: 1000; background: var(--page); color: var(--ink);
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; }
    .mk-brand { display: flex; flex-direction: column; align-items: center; gap: 12px; margin-bottom: 4px; }
    .mk-mark { width: 44px; height: 44px; border-radius: 13px; background: var(--green); color: var(--on-green);
      display: grid; place-items: center; font-weight: 700; font-size: 21px; }
    .mk-brand h1 { font-size: 24px; font-weight: 600; letter-spacing: -0.015em; }
    .mk-card { width: 380px; background: var(--panel); border-radius: var(--radius-panel); box-shadow: var(--shadow);
      padding: 28px; display: flex; flex-direction: column; gap: 16px; }
    .mk-card .field { margin: 0; }
    .mk-card .btn { width: 100%; justify-content: center; height: 40px; margin-top: 4px; }
    .mk-help { font-size: 13px; color: var(--ink-2); text-align: center; width: 380px; }
    .mk-local { width: 380px; background: var(--panel); border-radius: var(--radius-panel); box-shadow: var(--shadow);
      padding: 14px 18px; font-size: 13px; }
    .mk-local-title { font-size: 12px; font-weight: 500; color: var(--ink-2); margin-bottom: 6px; }
    .mk-local-row { display: flex; justify-content: space-between; padding: 3px 0; }
    .mk-local-row span:last-child, .mk-mono { font-family: var(--font-mono); font-size: 12px; color: var(--ink-2); }
    .mk-local-pass { margin-top: 6px; color: var(--ink-2); font-size: 12px; }
  `,

  top(ctx) {
    mk.main().prepend(
      mk.h(`<div class="mk-top">
        <div class="mk-search">${ctx.icons.search}<span class="mk-ph">Search organizations, contacts and deals</span></div>
        <button class="mk-avatar" aria-label="Menu for Nina Hart">NH</button>
      </div>`),
    )
  },

  async search(ctx) {
    const box = document.querySelector('.mk-search')
    box.classList.add('mk-focus')
    box.querySelector('.mk-ph').outerHTML = `<span>${ctx.term}</span><span class="mk-caret"></span>`
    const groups = await mk.results(ctx.term)
    const rows = groups
      .map(
        (g, gi) => `<div class="mk-group">
          <div class="mk-group-head">${g.kind} · <span class="num">${g.total}</span></div>
          ${g.items
            .map(
              (r, i) => `<div class="mk-result${gi === 0 && i === 0 ? ' active' : ''}">
                <div class="mk-r-name">${mk.esc(r.name)}</div><div class="mk-r-line">${mk.esc(r.line)}</div></div>`,
            )
            .join('')}
        </div>`,
      )
      .join('')
    box.append(mk.h(`<div class="mk-pop mk-results">${rows}</div>`))
  },

  menu(ctx) {
    document.querySelector('.mk-avatar').classList.add('open')
    const theme = (key, label) =>
      `<div class="mk-item${key === 'system' ? ' hover' : ''}">${ctx.icons[key]}${label}${
        key === ctx.theme ? `<span class="mk-tick">${ctx.icons.check}</span>` : ''
      }</div>`
    document.querySelector('.mk-top').append(
      mk.h(`<div class="mk-pop mk-menu">
        <div class="mk-menu-head"><div class="mk-menu-name">Nina Hart</div><div class="mk-menu-email">nina@example.com</div></div>
        <div class="mk-sep"></div>
        <div class="mk-caption">Theme</div>
        ${theme('light', 'Light')}${theme('dark', 'Dark')}${theme('system', 'System')}
        <div class="mk-sep"></div>
        <div class="mk-item">${ctx.icons.logOut}Sign out</div>
      </div>`),
    )
  },

  signin() {
    const local = mk.teammates
      .map((t) => `<div class="mk-local-row"><span>${t.name}</span><span>${t.email}</span></div>`)
      .join('')
    document.body.append(
      mk.h(`<div class="mk-signin">
        <div class="mk-brand"><div class="mk-mark">A</div><h1>Sign in to Accountable</h1></div>
        <div class="mk-card">
          <div class="field"><label>Email</label><input class="input" value="nina@example.com"></div>
          <div class="field"><label>Password</label><input class="input" type="password" value="sample-password"></div>
          <button class="btn btn-primary">Sign in</button>
        </div>
        <div class="mk-help">No account, or forgot your password? Ask whoever set up Accountable for your team.</div>
        <div class="mk-local">
          <div class="mk-local-title">Local mode: made-up teammates</div>
          ${local}
          <div class="mk-local-pass">Password for all three: <span class="mk-mono">sample-password</span></div>
        </div>
      </div>`),
    )
  },

  addedBy() {
    document
      .querySelector('.page-header > div')
      .append(
        mk.h(
          `<div class="mk-added">Added by <b>Nina Hart</b> on 12 Nov 2026 · Last changed by <b>Sam Okoro</b> on 9 Dec 2026</div>`,
        ),
      )
    document.querySelectorAll('.event-meta').forEach((meta, i) => {
      meta.insertAdjacentHTML('beforeend', `<span class="mk-by"> · ${mk.names[i % mk.names.length]}</span>`)
    })
  },
}
