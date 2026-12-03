// Shared sample data and helpers for the three mockups.
// The data follows the "Sample data" section of docs/spec.md, as if loaded on 3 Dec 2026.
// Mockups load the brand fonts from Google Fonts; the app itself bundles them (spec, concern 6).

const TODAY = '2026-12-03';

const STAGES = [
  { name: 'Intro Call', prob: 5, color: '#BFE3EF', ink: '#073B4C', open: true },
  { name: 'Follow-up Intro Call', prob: 10, color: '#93CFE3', ink: '#073B4C', open: true },
  { name: 'Demo', prob: 20, color: '#67BAD6', ink: '#073B4C', open: true },
  { name: 'Pilot Planning & Pricing', prob: 40, color: '#3BA5C9', ink: '#073B4C', open: true },
  { name: 'Pilot & Results', prob: 60, color: '#1F94BC', ink: '#FFFFFF', open: true },
  { name: 'Procurement & Contracting', prob: 85, color: '#118AB2', ink: '#FFFFFF', open: true },
  { name: 'Won', prob: 100, color: '#06D6A0', ink: '#073B4C', open: false },
  { name: 'Lost', prob: 0, color: '#9DB0B6', ink: '#073B4C', open: false },
];

const DEALS = [
  { name: 'Member wellness platform', org: 'Riverbend Community Wellness Center', contact: 'Maya Ortiz', stage: 0, value: 18000, prob: 5, close: '2027-03-12' },
  { name: 'Class attendance tracking', org: 'Steady Steps Falls Prevention', contact: 'Helen Park', stage: 1, value: 24000, prob: 10, close: '2027-02-19' },
  { name: 'Pulmonary rehab rollout', org: 'Northgate Pulmonary Rehab', contact: 'Elena Ruiz', stage: 2, value: 62000, prob: 20, close: '2026-11-12' },
  { name: 'Survivorship program pilot', org: 'Thrive After Cancer Exercise', contact: 'Grace Okafor', stage: 3, value: 45000, prob: 45, close: '2027-01-29', manual: true },
  { name: 'Outcomes reporting pilot', org: 'Harbor Heart & Lung Program', contact: 'Priya Natarajan', stage: 4, value: 96000, prob: 60, close: '2026-11-26' },
  { name: 'Multi-site expansion', org: 'Lakeside Cardiac Rehab', contact: 'Dana Whitfield', stage: 5, value: 150000, prob: 85, close: '2026-12-18' },
  { name: 'Pilot conversion', org: 'Northgate Pulmonary Rehab', contact: 'Tom Becker', stage: 6, value: 54000, prob: 100, close: '2026-12-01' },
  { name: 'Member app add-on', org: 'Thrive After Cancer Exercise', contact: 'Grace Okafor', stage: 6, value: 12000, prob: 100, close: '2026-10-14' },
  { name: 'Pulmonary module', org: 'Harbor Heart & Lung Program', contact: 'Priya Natarajan', stage: 6, value: 38000, prob: 100, close: '2026-09-22' },
  { name: 'Core cardiac rehab license', org: 'Lakeside Cardiac Rehab', contact: 'Marcus Lee', stage: 6, value: 72000, prob: 100, close: '2026-07-08' },
  { name: 'Corporate wellness bundle', org: 'Riverbend Community Wellness Center', contact: 'Maya Ortiz', stage: 7, value: 30000, prob: 0, close: '2026-10-27', lostAt: 4 },
  { name: 'Balance assessment tool', org: 'Steady Steps Falls Prevention', contact: 'Helen Park', stage: 7, value: 10000, prob: 0, close: '2026-08-18', lostAt: 1 },
];

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const REVENUE_WON = [72000, 0, 38000, 12000, 0, 54000];
const DEALS_WON = [1, 0, 1, 1, 0, 1];
const DEALS_LOST = [0, 1, 0, 1, 0, 0];

const FOLLOW_UPS = [
  { group: 'Overdue', date: '2026-11-24', type: 'Call', text: 'Walk through pilot results with the clinical team', on: 'Outcomes reporting pilot' },
  { group: 'Overdue', date: '2026-11-27', type: 'Email', text: 'Offer new demo dates after the cancellation', on: 'Pulmonary rehab rollout' },
  { group: 'Overdue', date: '2026-11-30', type: 'Note', text: 'Check whether the board approved next year’s budget', on: 'Helen Park' },
  { group: 'Overdue', date: '2026-12-01', type: 'Call', text: 'Confirm the purchase order number', on: 'Multi-site expansion' },
  { group: 'Today', date: '2026-12-03', type: 'Email', text: 'Send the two pricing options for the pilot', on: 'Survivorship program pilot' },
  { group: 'Coming up', date: '2026-12-07', type: 'Call', text: 'Second intro call with the operations lead', on: 'Member wellness platform' },
  { group: 'Coming up', date: '2026-12-09', type: 'Email', text: 'Chase contract redlines from their legal team', on: 'Multi-site expansion' },
];

const RECENT = [
  { kind: 'stage', text: 'Moved from Pilot Planning & Pricing to Pilot & Results', on: 'Outcomes reporting pilot', when: '2 hours ago' },
  { kind: 'call', text: 'Call with Dana Whitfield about rollout timing', on: 'Multi-site expansion', when: '5 hours ago' },
  { kind: 'email', text: 'Sent pilot proposal and success measures', on: 'Survivorship program pilot', when: 'Yesterday' },
  { kind: 'stage', text: 'Moved from Procurement & Contracting to Won', on: 'Pilot conversion', when: '1 Dec 2026' },
  { kind: 'note', text: 'Program runs 3 sites, 40 classes a week', on: 'Helen Park', when: '30 Nov 2026' },
  { kind: 'stage', text: 'Moved from Intro Call to Follow-up Intro Call', on: 'Class attendance tracking', when: '28 Nov 2026' },
];

// ---------- figures ----------
const openDeals = DEALS.filter((d) => STAGES[d.stage].open);
const OPEN_VALUE = openDeals.reduce((s, d) => s + d.value, 0);
const OPEN_EXPECTED = Math.round(openDeals.reduce((s, d) => s + (d.value * d.prob) / 100, 0));
const isLate = (d) => STAGES[d.stage].open && d.close < TODAY;

// Funnel: a deal counts at every stage up to the furthest it reached (spec, concern 1).
function funnelData() {
  const rows = STAGES.slice(0, 7).map((s, i) => {
    const reached = DEALS.filter((d) => {
      const furthest = d.stage === 7 ? d.lostAt : d.stage;
      return furthest !== undefined && furthest >= i;
    });
    return { stage: s, index: i, count: reached.length, value: reached.reduce((t, d) => t + d.value, 0) };
  });
  rows.forEach((r, i) => {
    r.share = i === 0 ? null : Math.round((r.count / rows[i - 1].count) * 100);
    r.lostHere = DEALS.filter((d) => d.lostAt === i).length;
  });
  let worst = 1;
  rows.forEach((r, i) => { if (i > 0 && r.share < rows[worst].share) worst = i; });
  rows[worst].worst = true;
  return rows;
}

// ---------- formatting ----------
const usd = (n) => '$' + Math.round(n).toLocaleString('en-US') + ' USD';
const usdShort = (n) => (n >= 1000 ? '$' + Math.round(n / 1000) + 'k' : '$' + n);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDate = (iso, year = true) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MON[m - 1]}` + (year ? ` ${y}` : '');
};

// ---------- charts (inline SVG) ----------
function lineChart({ w = 640, h = 240, stroke = '#037A5B', fill = '#06D6A0', grid = '#E6ECEE', axis = '#5B7680', id = 'lc' }) {
  const pad = { l: 56, r: 24, t: 20, b: 36 };
  const max = 80000;
  const x = (i) => pad.l + (i * (w - pad.l - pad.r)) / (MONTHS.length - 1);
  const y = (v) => pad.t + (h - pad.t - pad.b) * (1 - v / max);
  const ticks = [0, 20000, 40000, 60000, 80000];
  const pts = REVENUE_WON.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const area = `M${x(0)},${y(0)} L${pts.replace(/ /g, ' L')} L${x(5)},${y(0)} Z`;
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Revenue won by month, July to December 2026">
    <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${fill}" stop-opacity="0.28"/><stop offset="1" stop-color="${fill}" stop-opacity="0"/></linearGradient></defs>
    ${ticks.map((t) => `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(t)}" y2="${y(t)}" stroke="${grid}"/><text x="${pad.l - 10}" y="${y(t) + 4}" text-anchor="end" class="tick">${usdShort(t)}</text>`).join('')}
    <text transform="translate(14 ${pad.t + (h - pad.t - pad.b) / 2}) rotate(-90)" text-anchor="middle" class="axis-title">Revenue (USD)</text>
    <path d="${area}" fill="url(#${id})"/>
    <polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round"/>
    ${REVENUE_WON.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="${stroke}" stroke="#fff" stroke-width="2"><title>${MONTHS[i]} 2026: ${usd(v)}</title></circle>`).join('')}
    ${MONTHS.map((m, i) => `<text x="${x(i)}" y="${h - 12}" text-anchor="middle" class="tick">${m}</text>`).join('')}
    <text x="${x(5) - 8}" y="${y(54000) - 12}" text-anchor="end" class="direct">${usd(54000)}</text>
  </svg>`;
}

function barChart({ w = 360, h = 240, won = '#037A5B', lost = '#9DB0B6', grid = '#E6ECEE' }) {
  const pad = { l: 36, r: 12, t: 20, b: 36 };
  const max = 2;
  const band = (w - pad.l - pad.r) / MONTHS.length;
  const bw = Math.min(14, band / 3);
  const y = (v) => pad.t + (h - pad.t - pad.b) * (1 - v / max);
  const bar = (cx, v, color, label) =>
    v === 0 ? '' : `<path d="M${cx},${y(0)} V${y(v) + 4} q0,-4 4,-4 h${bw - 8} q4,0 4,4 V${y(0)} Z" fill="${color}"><title>${label}</title></path>`;
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Deals won and lost by month">
    ${[0, 1, 2].map((t) => `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(t)}" y2="${y(t)}" stroke="${grid}"/><text x="${pad.l - 10}" y="${y(t) + 4}" text-anchor="end" class="tick">${t}</text>`).join('')}
    ${MONTHS.map((m, i) => {
      const cx = pad.l + band * i + band / 2;
      return bar(cx - bw - 1, DEALS_WON[i], won, `${m}: ${DEALS_WON[i]} won`) + bar(cx + 1, DEALS_LOST[i], lost, `${m}: ${DEALS_LOST[i]} lost`) +
        `<text x="${cx}" y="${h - 12}" text-anchor="middle" class="tick">${m}</text>`;
    }).join('')}
  </svg>`;
}

const ICONS = {
  dashboard: '<path d="M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z"/>',
  orgs: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4"/>',
  contacts: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  deals: '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  pipeline: '<path d="M3 3h5v18H3zM10 3h5v12h-5zM17 3h4v8h-4z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/>',
  note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5"/>',
  stage: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
};
const icon = (name, size = 18) =>
  `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

const NAV = [
  ['dashboard', 'Dashboard'],
  ['orgs', 'Organizations'],
  ['contacts', 'Contacts'],
  ['deals', 'Deals'],
  ['pipeline', 'Pipeline'],
];
const SCREEN = location.hash === '#pipeline' ? 'pipeline' : 'dashboard';
