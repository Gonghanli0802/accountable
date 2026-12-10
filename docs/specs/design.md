# Spec: Design

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Decisions

### Decision 5: Eight stages and five brand colors

The brand gives five colors for things side by side (Sea Green, Marigold, Coral, Cerulean, Raspberry), and the pipeline has eight stages.

*Decided:* the stages are in order, so they use a single ramp from light to dark rather than eight different colors. The six open stages go from a light Cerulean tint to full Cerulean, Won is Sea Green, and Lost is a muted grey-blue. Raspberry is kept for alerts (late deals and overdue follow-ups) so that it always means something needs attention. See "Stage colors" under Design.

### Decision 6: Brand fonts with no internet connection

The brand fonts come from Google Fonts, but the app must work offline.

*Decided:* the fonts are bundled with the app through the Fontsource npm packages (`@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono`). Nothing is loaded from Google at run time.

### Decision 7: How money is written

The brand says "money is always shown with its currency", and "$" alone could be any dollar.

*Decided:* money is written as `$48,000 USD` in figures, cards, tables and forms. Where space is short, money is written short with its currency: `$96k USD` on the pipeline's column totals and the funnel's bars. Chart axes put the currency in the axis title, "Revenue (USD)", and show `$40k` on the ticks, so the labels stay short. Short money has at most one decimal (`$2.4k`) and moves up a unit rather than writing `$1000k` (`$1M`, then `$1B`). Values are whole dollars.

### Decision 14: What changes color in dark mode, and what doesn't

*Decided:* surfaces, text, lines, the navigation rail's background, and the text versions of the brand colors change. The surfaces are a neutral charcoal, from the Graphite mockup ("Chosen mockup" under Design): page `#0F1416`, panels a step lighter, a near-black rail, light grey ink, and Sea Green, Marigold, Coral, Cerulean and Raspberry lightened for text. This replaced the brand's earlier dark surfaces (page `#04232E`, black panels), which the first build used and which didn't look right; the brand skill now names Graphite's. Colors that carry meaning stay the same in both modes, so they always mean the same thing: the eight stage colors (with the same text on their badges), Sea Green primary buttons, Raspberry danger buttons and alert fills, the Won and Lost bars, and the rail's items and its Sea Green current section.

### Decision 15: Depth in dark mode

Dark surfaces show little of a shadow, so depth has to come mostly from color.

*Decided:* each layer is a step lighter than the one under it: the rail (`#0A0E10`), the page (`#0F1416`), panels and dialogs (`#171E21`), cards inside panels (`#1E272B`), then floating panels (`#232D31`). Shadows stay, in black, as a small extra lift. An open dialog dims the page with black at 65%. Still no outlines, as the brand asks.

### Decision 16: White text on Raspberry

White on Raspberry `#EF476F` is 3.6:1, under the 4.5:1 that small text needs, and the Delete button, the "Late" badge and the Overdue count all used it. Raspberry text on the Raspberry tint was 4.1:1.

*Decided:* in both modes, those three use deep Raspberry `#D62C55` with white text (4.8:1), and Raspberry text on the tint is `#C8284E` (4.6:1). It's a small change to light mode, made on purpose, so that all text meets AA. Raspberry still means something needs attention.

## Chosen mockup

The look follows **mockup 4**, `docs/mockups/4-combined.html`, with its screenshots beside it (`4-combined-dashboard.png`, `4-combined-pipeline.png` and `4-combined-pipeline-full.png`). It was chosen on 3 Dec 2026 from three mockups and combines two of them:

- **From mockup 2:** the dark navigation rail on the left, the funnel-shaped sales funnel, the two charts stacked beside it, the follow-ups in three columns (Overdue, Today, Coming up), recent activity as a timeline, and the whole pipeline board.
- **From mockup 3:** the four figures at the top of the dashboard, in one white panel, in place of mockup 2's dark panel. They're clearer and easier to read.
- **Why:** navigation belongs on the left rather than across the top, and mockup 2's funnel, follow-ups, activity and pipeline were the clearest of the three.

**Dark mode follows mockup 3, Graphite**, `docs/changes/dark-mode/mockups/3-graphite.css`, with its screenshots beside it (`3-graphite-dashboard.png` and `3-graphite-pipeline.png`). It was chosen by the user on 7 Dec 2026, after the first build's dark mode (the brand's teal page and black panels) didn't look right. Each of the three mockups was a set of dark token values loaded into the running app, so the screenshots show the real screens:

- **1 Layered:** the brand's teal page, with panels a little lighter than the page.
- **2 Brand-strict:** the brand's teal page and black panels, a black rail, and dimmed stage colors.
- **3 Graphite (chosen):** a neutral charcoal page, dark grey panels a step lighter, a near-black rail, and the stage colors unchanged.

Its colors are under "Colors" below (decisions 14 and 15). Screenshots of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`.

Where the mockup and this spec differ, the spec wins. The mockup's search box in the page header is left out, because search is per table. The mockup's sample data is for show, and the real sample data follows ["Sample data"](sample-data.md).

## Layout

Designed for a laptop or desktop screen, 1280px wide and up, and still usable at 1024px.

- **Navigation rail** on the left, 84px wide, the full height of the window, in Midnight: an "A" mark at the top (a 40px Sea Green rounded square with a Midnight letter), then the five sections, each a Lucide icon with a short label under it: Dashboard, Orgs, Contacts, Deals, Pipeline. Labels and icons are Sea Mist. The current section is a Sea Green rounded block with Midnight text and icon. Each item has the full section name as its accessible label and tooltip. At the foot of the rail, the light and dark toggle (["Light and dark mode"](light-and-dark-mode.md)), styled like a section item but never highlighted as the current one. In dark mode the rail's background is near-black `#0A0E10`, the darkest surface; its items, labels, icons and current section look the same in both modes.
- **Main area** on the page background (`#F0F4F5`, or `#0F1416` in dark mode), with 28px padding. Each page starts with its title (28px, semibold), a line under it in secondary text, and its main action button on the right ("Add deal"). The dashboard's title is "Good morning" (or afternoon, or evening), with today's date under it. Record pages show a link back to their table above the title ("← Deals").
- **Panels and cards** are white, with 14px rounded corners and no outline. Depth comes from a very soft shadow (`0 1px 2px rgba(7, 59, 76, 0.06)`), never from a border on one edge. Table rows are separated by a light line inside the panel (`#E6ECEE`). In dark mode, panels and dialogs are `#171E21`, cards inside them `#1E272B`, the shadow is black (`0 1px 2px rgba(0, 0, 0, 0.4)`), and rows are separated by `#263236` (decision 15).
- **Dialogs** open in the middle, 520px wide, over a dimmed page (in dark mode, dimmed with black at 65%). Forms and delete confirmations use dialogs, so a page never loses its place. Escape or Cancel closes them.

## Typography

| Use | Font | Size and weight |
|---|---|---|
| Page titles | Instrument Sans | 28px, 600 |
| Section and panel titles | Instrument Sans | 18px, 600 |
| Body, labels, table text | Instrument Sans | 14px, 400 (labels 500) |
| Small text, captions | Instrument Sans | 12px, 500 |
| Money, counts, percentages, dates in tables and figures | JetBrains Mono | as the text around it; dashboard figures 32px, 600 |
| The empty-dashboard welcome line | Instrument Serif | 22px, italic |

Numbers use tabular figures, so columns of numbers line up. Money is right-aligned in tables.

## Colors

Every color is a token in `frontend/src/styles/tokens.css`, with a light value and a dark value. Dark mode only changes the tokens' values; the rest of the app, charts included, takes its colors from the tokens and writes none of its own. Where this spec says white for a panel, card, chip or dialog, dark mode uses the panel color `#171E21`.

| Role | Light mode | Dark mode | Notes |
|---|---|---|---|
| Text | Midnight `#073B4C` | Light grey `#DCE3E5` (13.0:1 on panels, 14.3:1 on the page) | |
| Secondary text | `#5B7680` (4.8:1 on white) | `#98A6AB` (6.7:1 on panels, 7.4:1 on the page, 5.6:1 on floating panels) | |
| Page background | `#F0F4F5` | Charcoal `#0F1416` | |
| Panels, cards, dialogs | White | `#171E21` | |
| Soft surface | `#F6F9FA` | `#1E272B` | Cards inside panels |
| Floating panels | White, with a soft shadow | `#232D31`, with a black shadow | Select menus and chart tooltips, which open over panels and dialogs |
| Short messages | As today: white, a light grey outline, near-black text | The floating panel color, a `#263236` outline, the light grey text | |
| Lines | `#E6ECEE` | `#263236` | Table rows, chart grid lines |
| Primary button | Sea Green `#06D6A0`, Midnight text | The same | "Add deal", "Save" |
| Secondary button | White with a `#CDD8DB` outline, Midnight text | The panel color with a `#3A474C` outline, the light grey text | "Cancel", "Edit" |
| Danger button | Deep Raspberry `#D62C55`, white text (4.8:1), 600 weight | The same | Delete in dialogs (decision 16) |
| Links, focus rings, information | Cerulean `#118AB2` | Light Cerulean `#4CB5DA` (7.2:1 on panels, 7.9:1 on the page) | Focus ring 2px |
| Late deals, overdue follow-ups, errors | Raspberry, darkened to `#D62C55` for small text | Raspberry, lightened to `#F4708F` for small text (6.1:1 on panels, 6.7:1 on the page) | Badges filled with Raspberry ("Late", the Overdue count) use deep Raspberry `#D62C55` with white text in both modes (decision 16) |
| Navigation rail | Midnight `#073B4C`, Sea Mist `#CDD8DB` text | Near-black `#0A0E10`, Sea Mist text (13.3:1) | The current section in Sea Green with Midnight text |
| Sea Green for text | Dark `#037A5B` (5.3:1 on white) | Light `#5FE5BF` (10.8:1 on panels) | Positive change |
| Marigold for text | Dark `#8F6200` (5.4:1 on white) | Light `#FFD27A` (11.9:1 on panels) | |
| Coral for text | Dark `#B4532F` (5.0:1 on white) | Light `#F9A68C` (8.7:1 on panels) | |
| Muted | `#9DB0B6` | The same | Checkbox outlines, the Lost stage, arrows |
| Raspberry tint | `#FDE7EC` with `#C8284E` text (4.6:1) | `#3B1A22` with `#F4708F` text (5.6:1) | The form error box and the "biggest drop" chip (decision 16) |
| Tooltips and the chosen status filter | Midnight with white text | Sea Mist with black text (14.4:1) | |
| Shadows | Panels `0 1px 2px rgba(7, 59, 76, 0.06)` | Panels `0 1px 2px rgba(0, 0, 0, 0.4)`, dialogs `0 12px 40px rgba(0, 0, 0, 0.6)` | Decision 15 |

Sea Green and Marigold are never used for text on light backgrounds; their darker versions are, as the brand asks. On dark backgrounds, their lighter versions are. Gradients are left out, apart from a soft fill under the line chart's line.

**Contact status badges**, as small rounded labels: Lead in Marigold tint (`#FFF3D6`) with dark Marigold text, Qualified in Cerulean tint (`#DDF0F7`) with Cerulean-dark text (`#0B6383`), Customer in Sea Green tint (`#D9F8EE`) with dark Sea Green text. In dark mode the tints are dark and the text light: Lead `#352C15` with light Marigold text (9.7:1), Qualified `#132F3A` with `#7CC8E4` (7.5:1), Customer `#10332A` with light Sea Green text (8.8:1).

**Stage colors** (decision 5) appear as the stage pill in each column heading, as dots in the stage strip above the board, on the stage badge in tables, and in the funnel:

| Stage | Color |
|---|---|
| Intro Call | `#BFE3EF` |
| Follow-up Intro Call | `#93CFE3` |
| Demo | `#67BAD6` |
| Pilot Planning & Pricing | `#49ACCD` |
| Pilot & Results | `#1A7EA0` |
| Procurement & Contracting | Deep Cerulean `#0E7192` |
| Won | Sea Green `#06D6A0` |
| Lost | `#9DB0B6` |

Stage badges with a light background use Midnight text, and the darker ones white text. The stage colors and their text are the same in both modes (decision 14). On a dark panel, even the darkest, Procurement & Contracting, stands out at 3.1:1, above the 3:1 a shape needs.

## Tone

Plain business English, in sentence case: "Add deal", "Log activity", "Mark done", "No organization". Short labels, no jargon, and no exclamation marks. Dates are shown as "12 Dec 2026", and in recent activity as "2 hours ago" for the last day.

## Accessibility

Every control can be reached and used with the keyboard, with a visible Cerulean focus ring (light Cerulean in dark mode). Icon buttons have labels for screen readers. Text meets WCAG AA contrast (4.5:1, or 3:1 for large text) in both modes. Late and overdue are shown with a word ("Late", "Overdue"), not just with color.
