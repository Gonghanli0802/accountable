// Helpers shared by the three mockups. shoot.mjs loads this file, then one mockup's file,
// into the running app, and the mockup adds its top bar, menu, search results, sign-in
// screen and "Added by" lines to the real page. Nothing here changes the app's data.
window.mk = {
  h(html) {
    const template = document.createElement('template')
    template.innerHTML = html.trim()
    return template.content.firstElementChild
  },

  esc(text) {
    return String(text).replace(
      /[&<>"]/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
    )
  },

  main() {
    return document.querySelector('main.main')
  },

  // The name with the matched part wrapped in a span of the given class (no class: plain).
  mark(name, term, cls) {
    const at = name.toLowerCase().indexOf(term.toLowerCase())
    if (at < 0 || !cls) return mk.esc(name)
    const end = at + term.length
    return `${mk.esc(name.slice(0, at))}<span class="${cls}">${mk.esc(name.slice(at, end))}</span>${mk.esc(name.slice(end))}`
  },

  // The search as the spec describes it, worked out from the real sample data: names that
  // contain the text, starting-with first, then A to Z, five of each kind, with totals.
  async results(term) {
    const get = (path) => fetch(`/api${path}`).then((r) => r.json())
    const [orgs, contacts, deals, stages] = await Promise.all([
      get('/organizations'),
      get('/contacts'),
      get('/deals'),
      get('/stages'),
    ])
    const stageName = Object.fromEntries(stages.map((s) => [s.key, s.name]))
    const t = term.toLowerCase()
    const starts = (row) => (row.name.toLowerCase().startsWith(t) ? 0 : 1)
    const pick = (rows, line) => {
      const hits = rows.filter((r) => r.name.toLowerCase().includes(t))
      hits.sort((a, b) => starts(a) - starts(b) || a.name.localeCompare(b.name))
      return {
        total: hits.length,
        items: hits.slice(0, 5).map((r) => ({ name: r.name, line: line(r) })),
      }
    }
    const noOrg = 'No organization'
    return [
      { kind: 'Organizations', icon: 'building', ...pick(orgs, (o) => o.industry || '') },
      { kind: 'Contacts', icon: 'user', ...pick(contacts, (c) => c.organization_name || noOrg) },
      {
        kind: 'Deals',
        icon: 'dollar',
        ...pick(deals, (d) => `${d.organization_name || noOrg} · ${stageName[d.stage]}`),
      },
    ].filter((g) => g.total > 0)
  },

  // The made-up teammates of local mode, as in docs/specs/sign-in.md.
  teammates: [
    { name: 'Nina Hart', email: 'nina@example.com' },
    { name: 'Sam Okoro', email: 'sam@example.com' },
    { name: 'casey', email: 'casey@example.com' },
  ],

  // Who added each timeline entry, for show: the mockups' data isn't real.
  names: ['Nina Hart', 'Sam Okoro', 'Sample data', 'casey', 'Nina Hart', 'Sample data'],
  initials: { 'Nina Hart': 'NH', 'Sam Okoro': 'SO', casey: 'C' },
}
