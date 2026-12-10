// Mockup 2, Header row: no separate bar. The search box and your initials sit in each
// page's title row, beside its buttons, where mockup 4 put its search box, so no height
// is lost. Initials in a Cerulean tint. The sign-in screen is split, with the rail's color
// on the left.
window.MOCK = {
  name: 'Header row',
  css: `
    .theme-toggle { display: none !important; }
    .page-header .actions { position: relative; }
    .mk2-search { position: relative; display: flex; align-items: center; gap: 8px; width: 300px; height: 38px;
      padding: 0 12px; background: var(--panel); border-radius: var(--radius-control); box-shadow: var(--shadow);
      color: var(--ink-2); font-size: 14px; margin-right: 4px; }
    .mk2-search svg { flex: none; }
    .mk2-search.mk-focus { box-shadow: var(--focus), var(--shadow); color: var(--ink); }
    .mk-caret { width: 1px; height: 18px; background: var(--ink); margin-left: -7px; }
    .mk2-avatar { width: 38px; height: 38px; border-radius: 50%; border: 0; background: var(--blue-tint);
      color: var(--link); font: 600 13px var(--font-sans); letter-spacing: 0.03em; display: grid; place-items: center;
      margin-left: 6px; flex: none; }
    .mk2-avatar.open { box-shadow: var(--focus); }
    .mk-pop { position: absolute; z-index: 50; background: var(--popover); border-radius: 12px;
      box-shadow: var(--shadow-dialog); padding: 6px; color: var(--ink); }
    .mk2-results { top: 46px; left: 0; width: 470px; padding: 8px; }
    .mk2-group-head { display: flex; justify-content: space-between; font-size: 12px; font-weight: 500;
      color: var(--ink-2); padding: 8px 10px 4px; }
    .mk2-result { display: flex; gap: 11px; align-items: center; padding: 7px 10px; border-radius: 8px; }
    .mk2-result.active { background: var(--soft); }
    .mk2-kind { width: 30px; height: 30px; border-radius: 8px; background: var(--soft); color: var(--ink-2);
      display: grid; place-items: center; flex: none; }
    .mk2-result.active .mk2-kind { background: var(--panel); }
    .mk2-r-name { font-size: 14px; }
    .mk2-hl { font-weight: 700; }
    .mk2-r-line { font-size: 12px; color: var(--ink-2); margin-top: 1px; }
    .mk2-menu { top: 46px; right: 0; width: 280px; }
    .mk2-menu-head { display: flex; gap: 11px; align-items: center; padding: 10px; }
    .mk2-menu-head .mk2-avatar { margin: 0; width: 40px; height: 40px; }
    .mk2-menu-name { font-weight: 600; font-size: 14px; }
    .mk2-menu-email { font-size: 12px; color: var(--ink-2); }
    .mk-sep { height: 1px; background: var(--line); margin: 6px 4px; }
    .mk2-caption { font-size: 12px; font-weight: 500; color: var(--ink-2); padding: 6px 10px 6px; }
    .mk2-seg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; background: var(--page);
      padding: 3px; border-radius: 10px; margin: 0 8px 6px; }
    .mk2-seg div { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 0 7px;
      border-radius: 8px; font-size: 12px; font-weight: 500; color: var(--ink-2); }
    .mk2-seg .on { background: var(--green-tint); color: var(--green-dark); font-weight: 600; }
    .mk2-item { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 8px; font-size: 14px; }
    .mk2-by { display: flex; gap: 8px; margin-top: 8px; }
    .mk2-chip { display: inline-flex; align-items: center; gap: 7px; padding: 3px 11px 3px 3px; border-radius: 20px;
      background: var(--panel); box-shadow: var(--shadow); font-size: 12px; color: var(--ink-2); }
    .mk2-chip b { color: var(--ink); font-weight: 600; }
    .mk2-mini { width: 22px; height: 22px; border-radius: 50%; background: var(--blue-tint); color: var(--link);
      font: 600 10px var(--font-sans); display: inline-grid; place-items: center; flex: none; }
    .mk2-meta-by { display: inline-flex; align-items: center; gap: 5px; margin-left: 6px; }
    .mk2-meta-by .mk2-mini { width: 18px; height: 18px; font-size: 9px; }
    .mk2-signin { position: fixed; inset: 0; z-index: 1000; display: grid; grid-template-columns: 44% 1fr;
      background: var(--page); color: var(--ink); }
    .mk2-side { background: var(--rail-bg); color: var(--rail-ink); padding: 40px 52px; display: flex; flex-direction: column; }
    .mk2-word { display: flex; align-items: center; gap: 12px; font-size: 18px; font-weight: 600; color: var(--white); }
    .mk-mark { width: 40px; height: 40px; border-radius: 12px; background: var(--green); color: var(--on-green);
      display: grid; place-items: center; font-weight: 700; font-size: 19px; }
    .mk2-line { margin: auto 0; font-family: var(--font-serif); font-style: italic; font-size: 42px; line-height: 1.15;
      color: var(--white); max-width: 460px; }
    .mk2-foot { font-size: 12px; }
    .mk2-form-side { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; }
    .mk2-card { width: 380px; background: var(--panel); border-radius: var(--radius-panel); box-shadow: var(--shadow);
      padding: 30px 28px; display: flex; flex-direction: column; gap: 16px; }
    .mk2-card h1 { font-size: 24px; font-weight: 600; letter-spacing: -0.015em; }
    .mk2-card .field { margin: 0; }
    .mk2-card .btn { width: 100%; justify-content: center; height: 40px; }
    .mk2-help { font-size: 13px; color: var(--ink-2); }
    .mk2-local { width: 380px; font-size: 13px; color: var(--ink-2); padding: 0 6px; }
    .mk2-local b { color: var(--ink); font-weight: 600; }
    .mk2-local code { font-family: var(--font-mono); font-size: 12px; }
  `,

  actions() {
    let actions = document.querySelector('.page-header .actions')
    if (!actions) {
      actions = mk.h('<div class="actions"></div>')
      document.querySelector('.page-header').append(actions)
    }
    return actions
  },

  top(ctx) {
    const actions = this.actions()
    actions.prepend(
      mk.h(`<div class="mk2-search">${ctx.icons.search}<span class="mk-ph">Search orgs, contacts, deals</span></div>`),
    )
    actions.append(mk.h(`<button class="mk2-avatar" aria-label="Menu for Nina Hart">NH</button>`))
  },

  async search(ctx) {
    const box = document.querySelector('.mk2-search')
    box.classList.add('mk-focus')
    box.querySelector('.mk-ph').outerHTML = `<span>${ctx.term}</span><span class="mk-caret"></span>`
    const groups = await mk.results(ctx.term)
    const rows = groups
      .map(
        (g, gi) => `<div>
          <div class="mk2-group-head"><span>${g.kind}</span><span class="num">${g.total}</span></div>
          ${g.items
            .map(
              (r, i) => `<div class="mk2-result${gi === 0 && i === 0 ? ' active' : ''}">
                <span class="mk2-kind">${ctx.icons[g.icon]}</span>
                <div><div class="mk2-r-name">${mk.mark(r.name, ctx.term, 'mk2-hl')}</div>
                <div class="mk2-r-line">${mk.esc(r.line)}</div></div></div>`,
            )
            .join('')}
        </div>`,
      )
      .join('')
    box.append(mk.h(`<div class="mk-pop mk2-results">${rows}</div>`))
  },

  menu(ctx) {
    document.querySelector('.mk2-avatar').classList.add('open')
    const seg = (key, label) => `<div class="${key === ctx.theme ? 'on' : ''}">${ctx.icons[key]}${label}</div>`
    this.actions().append(
      mk.h(`<div class="mk-pop mk2-menu">
        <div class="mk2-menu-head"><span class="mk2-avatar">NH</span>
          <div><div class="mk2-menu-name">Nina Hart</div><div class="mk2-menu-email">nina@example.com</div></div></div>
        <div class="mk-sep"></div>
        <div class="mk2-caption">Theme</div>
        <div class="mk2-seg">${seg('light', 'Light')}${seg('dark', 'Dark')}${seg('system', 'System')}</div>
        <div class="mk-sep"></div>
        <div class="mk2-item">${ctx.icons.logOut}Sign out</div>
      </div>`),
    )
  },

  signin() {
    const local = mk.teammates.map((t) => `<b>${t.name}</b> <code>${t.email}</code>`).join(', ')
    document.body.append(
      mk.h(`<div class="mk2-signin">
        <div class="mk2-side">
          <div class="mk2-word"><div class="mk-mark">A</div>Accountable</div>
          <div class="mk2-line">Every customer, deal and follow-up, in one place.</div>
          <div class="mk2-foot">The sales CRM for our team</div>
        </div>
        <div class="mk2-form-side">
          <div class="mk2-card">
            <h1>Sign in</h1>
            <div class="field"><label>Email</label><input class="input" value="nina@example.com"></div>
            <div class="field"><label>Password</label><input class="input" type="password" value="sample-password"></div>
            <button class="btn btn-primary">Sign in</button>
            <div class="mk2-help">No account, or forgot your password? Ask whoever set up Accountable for your team.</div>
          </div>
          <div class="mk2-local">Local mode: sign in as ${local}, with the password <code>sample-password</code>.</div>
        </div>
      </div>`),
    )
  },

  addedBy() {
    document.querySelector('.page-header > div').append(
      mk.h(`<div class="mk2-by">
        <span class="mk2-chip"><span class="mk2-mini">NH</span>Added by <b>Nina Hart</b> · 12 Nov 2026</span>
        <span class="mk2-chip"><span class="mk2-mini">SO</span>Last changed by <b>Sam Okoro</b> · 9 Dec 2026</span>
      </div>`),
    )
    document.querySelectorAll('.event-meta').forEach((meta, i) => {
      const name = mk.names[i % mk.names.length]
      const mini = mk.initials[name] ? `<span class="mk2-mini">${mk.initials[name]}</span>` : ''
      meta.insertAdjacentHTML('beforeend', `<span class="mk2-meta-by">${mini}${name}</span>`)
    })
  },
}
