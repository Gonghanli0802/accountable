// Mockup 3, Top panel: a white panel across the top of every page, holding a wide search
// and, on the right, your initials in Sea Green with your name beside them. The results
// open as one wide panel with a column for each kind. The sign-in screen is a white panel
// on the rail's color.
window.MOCK = {
  name: 'Top panel',
  css: `
    .theme-toggle { display: none !important; }
    .mk3-bar { position: relative; display: flex; align-items: center; gap: 12px; height: 56px; padding: 0 8px 0 18px;
      background: var(--panel); border-radius: var(--radius-panel); box-shadow: var(--shadow); margin: -6px 0 24px;
      color: var(--ink); }
    .mk3-bar.mk-focus { box-shadow: var(--focus), var(--shadow); }
    .mk3-search { flex: 1; max-width: 640px; display: flex; align-items: center; gap: 10px; color: var(--ink-2);
      font-size: 14px; height: 40px; }
    .mk3-search svg { flex: none; }
    .mk3-bar.mk-focus .mk3-search { color: var(--ink); }
    .mk-caret { width: 1px; height: 18px; background: var(--ink); margin-left: -9px; }
    .mk3-who { margin-left: auto; display: flex; align-items: center; gap: 9px; padding: 6px 10px 6px 6px; border: 0;
      border-radius: 12px; background: transparent; color: var(--ink); font: 500 14px var(--font-sans); }
    .mk3-who svg { color: var(--ink-2); }
    .mk3-who.open { background: var(--soft); }
    .mk3-avatar { width: 34px; height: 34px; border-radius: 50%; background: var(--green); color: var(--on-green);
      font: 600 12px var(--font-sans); letter-spacing: 0.03em; display: grid; place-items: center; flex: none; }
    .mk-pop { position: absolute; z-index: 50; background: var(--popover); border-radius: 12px;
      box-shadow: var(--shadow-dialog); padding: 6px; color: var(--ink); }
    .mk3-results { top: 64px; left: 0; right: 0; padding: 16px; display: grid; grid-template-columns: repeat(3, 1fr);
      gap: 14px; }
    .mk3-col-head { font-size: 12px; font-weight: 500; color: var(--ink-2); padding: 0 10px 6px; }
    .mk3-result { padding: 9px 10px; border-radius: 8px; }
    .mk3-result.active { background: var(--soft); }
    .mk3-r-name { font-size: 14px; font-weight: 500; }
    .mk3-hl { background: var(--marigold-tint); color: var(--ink); border-radius: 3px; padding: 0 1px; }
    .mk3-r-line { font-size: 12px; color: var(--ink-2); margin-top: 2px; }
    .mk3-hint { grid-column: 1 / -1; font-size: 12px; color: var(--ink-2); padding: 8px 10px 0;
      border-top: 1px solid var(--line); }
    .mk3-menu { top: 64px; right: 0; width: 250px; }
    .mk3-signed { padding: 10px 10px 8px; font-size: 12px; color: var(--ink-2); }
    .mk3-signed div { font-size: 14px; color: var(--ink); margin-top: 1px; }
    .mk-sep { height: 1px; background: var(--line); margin: 6px 4px; }
    .mk3-caption { font-size: 12px; font-weight: 500; color: var(--ink-2); padding: 6px 10px 2px; }
    .mk3-item { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 8px; font-size: 14px; }
    .mk3-item svg { color: var(--ink-2); }
    .mk3-radio { margin-left: auto; width: 16px; height: 16px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--muted); }
    .mk3-radio.on { box-shadow: inset 0 0 0 5px var(--green); }
    .mk3-by { color: var(--ink); }
    .mk3-signin { position: fixed; inset: 0; z-index: 1000; background: var(--rail-bg); color: var(--ink);
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 22px; }
    .mk3-card { width: 400px; background: var(--panel); border-radius: var(--radius-panel);
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.35); padding: 30px 30px 26px; display: flex; flex-direction: column; gap: 16px; }
    .mk3-word { display: flex; align-items: center; gap: 11px; font-size: 17px; font-weight: 600; margin-bottom: 6px; }
    .mk-mark { width: 36px; height: 36px; border-radius: 11px; background: var(--green); color: var(--on-green);
      display: grid; place-items: center; font-weight: 700; font-size: 17px; }
    .mk3-card h1 { font-size: 22px; font-weight: 600; letter-spacing: -0.015em; }
    .mk3-card .field { margin: 0; }
    .mk3-card .btn { width: 100%; justify-content: center; height: 40px; margin-top: 2px; }
    .mk3-help { font-size: 13px; color: var(--ink-2); }
    .mk3-local { display: flex; flex-direction: column; align-items: center; gap: 10px; color: var(--rail-ink); font-size: 12px; }
    .mk3-chips { display: flex; gap: 10px; }
    .mk3-chip { background: rgba(205, 216, 219, 0.1); color: var(--white); border-radius: 10px; padding: 8px 12px;
      font-size: 13px; font-weight: 500; }
    .mk3-chip span { display: block; font-family: var(--font-mono); font-size: 11px; color: var(--rail-ink); font-weight: 400; }
    .mk3-local code { font-family: var(--font-mono); color: var(--white); }
  `,

  top(ctx) {
    mk.main().prepend(
      mk.h(`<div class="mk3-bar">
        <div class="mk3-search">${ctx.icons.search}<span class="mk-ph">Search organizations, contacts and deals</span></div>
        <button class="mk3-who" aria-label="Menu for Nina Hart"><span class="mk3-avatar">NH</span>Nina Hart${ctx.icons.chevronDown}</button>
      </div>`),
    )
  },

  async search(ctx) {
    document.querySelector('.mk3-bar').classList.add('mk-focus')
    document.querySelector('.mk3-search .mk-ph').outerHTML = `<span>${ctx.term}</span><span class="mk-caret"></span>`
    const groups = await mk.results(ctx.term)
    const cols = groups
      .map(
        (g, gi) => `<div>
          <div class="mk3-col-head">${g.kind} · <span class="num">${g.total}</span></div>
          ${g.items
            .map(
              (r, i) => `<div class="mk3-result${gi === 0 && i === 0 ? ' active' : ''}">
                <div class="mk3-r-name">${mk.mark(r.name, ctx.term, 'mk3-hl')}</div>
                <div class="mk3-r-line">${mk.esc(r.line)}</div></div>`,
            )
            .join('')}
        </div>`,
      )
      .join('')
    document
      .querySelector('.mk3-bar')
      .append(
        mk.h(
          `<div class="mk-pop mk3-results">${cols}<div class="mk3-hint">Up to five of each kind. Type more to narrow the list.</div></div>`,
        ),
      )
  },

  menu(ctx) {
    document.querySelector('.mk3-who').classList.add('open')
    const theme = (key, label) =>
      `<div class="mk3-item">${ctx.icons[key]}${label}<span class="mk3-radio${key === ctx.theme ? ' on' : ''}"></span></div>`
    document.querySelector('.mk3-bar').append(
      mk.h(`<div class="mk-pop mk3-menu">
        <div class="mk3-signed">Signed in as<div>nina@example.com</div></div>
        <div class="mk-sep"></div>
        <div class="mk3-caption">Theme</div>
        ${theme('light', 'Light')}${theme('dark', 'Dark')}${theme('system', 'System')}
        <div class="mk-sep"></div>
        <div class="mk3-item">${ctx.icons.logOut}Sign out</div>
      </div>`),
    )
  },

  signin() {
    const chips = mk.teammates
      .map((t) => `<div class="mk3-chip">${t.name}<span>${t.email}</span></div>`)
      .join('')
    document.body.append(
      mk.h(`<div class="mk3-signin">
        <div class="mk3-card">
          <div class="mk3-word"><div class="mk-mark">A</div>Accountable</div>
          <h1>Sign in</h1>
          <div class="field"><label>Email</label><input class="input" value="nina@example.com"></div>
          <div class="field"><label>Password</label><input class="input" type="password" value="sample-password"></div>
          <button class="btn btn-primary">Sign in</button>
          <div class="mk3-help">No account, or forgot your password? Ask whoever set up Accountable for your team.</div>
        </div>
        <div class="mk3-local">Local mode: made-up teammates, all with the password <code>sample-password</code>
          <div class="mk3-chips">${chips}</div></div>
      </div>`),
    )
  },

  addedBy() {
    const details = document.querySelector('dl.details')
    details.insertAdjacentHTML(
      'beforeend',
      `<dt>Added by</dt><dd>Nina Hart <span class="caption">· 12 Nov 2026</span></dd>
       <dt>Last changed by</dt><dd>Sam Okoro <span class="caption">· 9 Dec 2026</span></dd>`,
    )
    document.querySelectorAll('.event-meta').forEach((meta, i) => {
      meta.insertAdjacentHTML('afterbegin', `<span class="mk3-by">${mk.names[i % mk.names.length]}</span> · `)
    })
  },
}
