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
- **Why:** on a computer, navigation belongs on the left rather than across the top, and mockup 2's funnel, follow-ups, activity and pipeline were the clearest of the three.

**Dark mode follows mockup 3, Graphite**, `docs/changes/dark-mode/mockups/3-graphite.css`, with its screenshots beside it (`3-graphite-dashboard.png` and `3-graphite-pipeline.png`). It was chosen by the user on 7 Dec 2026, after the first build's dark mode (the brand's teal page and black panels) didn't look right. Each of the three mockups was a set of dark token values loaded into the running app, so the screenshots show the real screens:

- **1 Layered:** the brand's teal page, with panels a little lighter than the page.
- **2 Brand-strict:** the brand's teal page and black panels, a black rail, and dimmed stage colors.
- **3 Graphite (chosen):** a neutral charcoal page, dark grey panels a step lighter, a near-black rail, and the stage colors unchanged.

Its colors are under "Colors" below (decisions 14 and 15). Screenshots of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`.

Where a mockup and this spec differ, the spec wins. Mockup 4's search box in the page header is where the search sits, as in mockup 2 below (["Search"](search.md)). The mockups' sample data is for show, and the real sample data follows ["Sample data"](sample-data.md).

**Sign-in, search, the menu and "Added by" follow mockup 2, Header row**, `docs/changes/multi-user/mockups/2-header-row.js`, with its screenshots beside it: `2-header-row-dashboard.png`, `-pipeline.png`, `-search.png`, `-menu-dark.png`, `-record.png` and `-sign-in.png`, all on one board in `2-header-row-board.png`. It was chosen by the user on 10 Dec 2026 from three mockups, each loaded into the running app by `shoot.mjs` in the same folder:

- **1 Calm:** a quiet row above each page's title, with a white search box and your initials in Midnight, and the sign-in form in one white panel.
- **2 Header row (chosen):** the search box and your initials in each page's title row, beside its buttons, where mockup 4 put its search box, so the page loses no height. Initials in a Cerulean tint, results with an icon for each kind, the theme as three choices side by side, "Added by" as chips, and a sign-in screen split in two.
- **3 Top panel:** a white panel across the top of every page, with a wide search and your name beside your initials, results in three columns, and the sign-in form on the rail's color.

Its parts are under "Layout", "Typography" and "Colors" below. The names beside its timeline entries are for show.

**The phone and tablet layouts follow mockup 2, Top bar**, `docs/changes/adptive-view/mockups/2-top-bar.mjs`, with its screenshots beside it: every screen on `2-top-bar-iphone-board.png` and `2-top-bar-ipad-board.png`, and the dashboard and pipeline on their own (`2-top-bar-iphone-dashboard.png`, `-iphone-pipeline.png`, `-ipad-dashboard.png` and `-ipad-pipeline.png`). It was chosen by the user on 23 Dec 2026 from three mockups, each drawn over the running app by `shoot.mjs` in the same folder:

- **1 Tab bar:** the rail along the bottom of a phone, and kept on the left of a tablet. On a phone, buttons as icons, and follow-ups straight after the figures.
- **2 Top bar (chosen):** a Midnight bar across the top of both. A phone opens the five sections from a menu button, and a tablet spells them out. Buttons keep their words, the dashboard keeps the computer's order, a phone shows all eight stages at once, and the Move button is as wide as its card.
- **3 Search first:** the search box always open at the top, a floating bar with the five sections at the bottom of both, and one large figure with three small ones.

Its parts are under "On phones and tablets" below. `2-top-bar-more-board.png`, drawn after the choice, adds the search opened from its icon, and dark mode, which the user agreed to the same day. In a table that scrolls sideways, the Name column stays in place, which the user chose the same day from a drawing of both options. The computer layout keeps its rail on the left.

## Layout

This is the computer layout, for windows 1280px wide and up. Smaller windows get the tablet or the phone layout (see "On phones and tablets" below).

- **Navigation rail** on the left, 84px wide, the full height of the window, in Midnight: an "A" mark at the top (a 40px Sea Green rounded square with a Midnight letter), then the five sections, each a Lucide icon with a short label under it: Dashboard, Orgs, Contacts, Deals, Pipeline. Labels and icons are Sea Mist. The current section is a Sea Green rounded block with Midnight text and icon. Each item has the full section name as its accessible label and tooltip. The theme isn't on the rail but in the menu under your initials (["Light and dark mode"](light-and-dark-mode.md)). In dark mode the rail's background is near-black `#0A0E10`, the darkest surface; its items, labels, icons and current section look the same in both modes.
- **Main area** on the page background (`#F0F4F5`, or `#0F1416` in dark mode), with 28px padding. Each page starts with its header row: its title (28px, semibold) with a line under it in secondary text on the left, and on the right, in this order, the search box, the page's own buttons ("Add deal"; "Edit" and "Delete" on record pages) and your initials. Every page has the search box and the initials, "Not found" and a page that's still loading included. The dashboard's title is "Good morning" (or afternoon, or evening), with today's date under it, both in the team's time zone ([decision 18](platform.md#decision-18-one-time-zone-for-the-team)). Record pages show a link back to their table above the title ("← Deals"), and under the title's line, who added the record and who last changed it, as chips (below).
- **Search box** (["Search"](search.md)): 300px wide and 38px high, white with 10px corners and the panels' soft shadow, no outline, with a 16px Lucide search icon and the placeholder in secondary text. While you type in it, it shows the 2px Cerulean focus ring. A long title wraps onto a second line rather than squeezing it.
- **Search results:** a floating panel 470px wide under the box, lined up with its left edge and kept inside the window, with 12px corners, the dialog shadow and 8px padding. Each group's heading is 12px secondary text, the kind on the left and its count on the right. Each result has the kind's 15px icon in a 30px square with 8px corners on the soft surface, then the name in 14px, with the matched part in bold, and its line under it in 12px secondary text. The chosen result has 8px corners on the soft surface, and its icon square turns to the panel color.
- **Initials button:** a 38px circle in Cerulean tint with the initials in the links' Cerulean, 13px, semibold, after the page's buttons. While the menu is open it shows the focus ring.
- **The menu under your initials:** a floating panel 280px wide, lined up with the button's right edge, with 12px corners and the dialog shadow. At the top, a 40px initials circle beside your name (14px, semibold) and email (12px, secondary text); then a line; the caption "Theme" (12px, secondary text); the three theme choices side by side on a track of the page color with 10px corners, each an icon above its name (12px, medium), the current one in Sea Green tint with dark Sea Green text, semibold; another line; and "Sign out" with its icon.
- **"Added by" chips** on record pages, side by side under the title's line: each a pill in the panel color with the panels' soft shadow, holding a 22px initials circle (as the initials button) and 12px secondary text with the name in semibold Midnight ink: "Added by **Nina Hart** · 3 Dec 2026". "Sample data" has no circle. In timelines and recent activity, who added each entry ends its line of details, with an 18px initials circle.
- **Sign-in screen** with no rail and no page header, split in two (["Signing in"](sign-in.md#signing-in)). The left 44% is in the rail's color (Midnight, or near-black `#0A0E10` in dark mode), with 40px by 52px of padding: at the top, the "A" mark (as on the rail) beside "Accountable" in white, 18px, semibold; in the middle, "Every customer, deal and follow-up, in one place." in white Instrument Serif; at the foot, "The sales CRM for our team" in 12px Sea Mist. The right side is the page background, with a white panel 380px wide in the middle (30px by 28px of padding): "Sign in" (24px, semibold), the Email and Password fields, the "Sign in" button the full width of the panel, and the help line in 13px secondary text. In local mode, under the panel, a line in 13px secondary text names the made-up teammates in semibold, with their emails and the password in JetBrains Mono.
- **Panels and cards** are white, with 14px rounded corners and no outline. Depth comes from a very soft shadow (`0 1px 2px rgba(7, 59, 76, 0.06)`), never from a border on one edge. Table rows are separated by a light line inside the panel (`#E6ECEE`). In dark mode, panels and dialogs are `#171E21`, cards inside them `#1E272B`, the shadow is black (`0 1px 2px rgba(0, 0, 0, 0.4)`), and rows are separated by `#263236` (decision 15).
- **Dialogs** open in the middle, 520px wide, over a dimmed page (in dark mode, dimmed with black at 65%). Forms and delete confirmations use dialogs, so a page never loses its place. Escape or Cancel closes them.

### On phones and tablets

The same colors, fonts, panels, corners, shadows, badges and stage colors as on a computer, in light and dark mode. What each page does is under ["The three layouts"](screen-sizes.md#the-three-layouts). These parts look different:

- **Top bar**, in place of the rail: across the full width, in the rail's colors (Midnight, or near-black `#0A0E10` in dark mode), and always in view as the page scrolls. The search and your initials are on it, so the page's header doesn't have them.
  - *On a phone* it's 56px high. From the left: a menu button (Lucide Menu, 22px) and "Accountable" in white, 16px, semibold. At the right end: a search icon and your initials, in a 36px circle.
  - *On a tablet* it's 64px high. From the left: the "A" mark, then the five sections in a row, each with its icon beside its short label (14px). The current one is a Sea Green rounded block, 44px high, as on the rail. At the right end: the search and your initials, in a 44px circle. A section has 13px of padding on each side, or 10px in a window under 820px, so that the sections don't touch the search icon on the narrowest iPad.
- **Sections menu**, on a phone: a panel in the bar's color, 280px wide and the full height of the window, over the left of the page, which is dimmed. A cross (Lucide X) takes the menu button's place, beside "Accountable". Under it are the five sections by their full names ("Organizations", not "Orgs"), each 52px high, with its icon beside its name in 16px. The current one is a Sea Green rounded block.
- **Search:** an icon on the bar in a window under 1100px. Tapping it puts the search box across the whole bar, 44px high, in the panel color, with a cross at its right end. From 1100px up the box is always there, 280px wide. The results look as they do on a computer. On a phone they're as wide as the window, less 16px on each side.
- **Page header:** the title (24px on a phone, 28px on a tablet) with its line under it on the left, and the page's button, with its words, on the right. A record page has its link back above the title. On a phone, its "Edit" and "Delete" buttons sit side by side under the title, its line and the chips, and share the full width.
- **Main area:** 16px of padding at the sides on a phone, and 28px on a tablet, as on a computer.
- **The four figures:** on a phone, one to a line with a thin line between them, the label with its note under it on the left, and the figure (22px) with "USD" under it on the right. On a tablet, side by side as on a computer, in 27px. A figure too long for its place, such as `$1,250,000` on an iPad held upright, is drawn smaller so that it fits.
- **The funnel's bars** are 46px high and hold two centred lines: the stage's name, then its count and value in 12px.
- **The strip of stages**, on a phone: eight white chips in two rows of four, each at least 44px high, with the stage's dot and short name (11px) above its number of deals (14px, semibold). The stage on screen has the colors of the chosen status filter.
- **Move button:** the full width of its card, at the card's foot, 40px high, in the panel color with the panels' soft shadow and 8px corners. It has an icon (Lucide ArrowLeftRight) and the word "Move", 13px, semibold.
- **Move list:** a floating panel 300px wide, with 12px corners and the dialog shadow. The page behind it isn't dimmed. At the top, "Move Balance program license" (15px, semibold) and "Pick a stage. It goes to the top." (12px, secondary text). Then the eight stages, each 44px high, with a 12px dot in its color and its full name (15px). The deal's own stage is on the soft surface, in secondary text, with "Here now" at its right end. On a phone the list opens above or below the button, wherever it fits. On a tablet it opens beside the card, so the card stays in view. It's always inside the window, and scrolls if it's taller.
- **Sign-in screen:** on a phone, one column on the rail's color: the "A" mark beside "Accountable" in white, then the white panel, as wide as the window less 16px on each side, then local mode's list of teammates in Sea Mist. The Instrument Serif line and the caption at the foot are left out. On a tablet it's split in two, as on a computer.
- **The Name column** of a table that scrolls sideways has the panel's color, so nothing shows through it, and a soft shadow on its right while other columns are behind it, never a line. In the phone layout it's 128px wide, and long names wrap.
- **Dialogs** in the phone layout are the window's width, less 16px on each side.
- **What you tap** is at least 44px high (see ["Touch"](screen-sizes.md#touch)). Icons, checkboxes and badges are drawn at their usual size, with the extra room around them.

## Typography

| Use | Font | Size and weight |
|---|---|---|
| Page titles | Instrument Sans | 28px, 600 (24px in the phone layout) |
| Section and panel titles | Instrument Sans | 18px, 600 |
| Body, labels, table text | Instrument Sans | 14px, 400 (labels 500) |
| Small text, captions | Instrument Sans | 12px, 500 |
| Text in fields, in the phone and tablet layouts | Instrument Sans | 16px, 400, so Safari doesn't zoom in |
| Money, counts, percentages, dates in tables and figures | JetBrains Mono | as the text around it; dashboard figures 32px, 600 (27px in the tablet layout, 22px in the phone layout) |
| The empty-dashboard welcome line | Instrument Serif | 22px, italic |
| The sign-in screen's line | Instrument Serif | 42px, italic (down to 31px on a tablet held upright, so that "follow-up" is never split) |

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
| Floating panels | White, with a soft shadow | `#232D31`, with a black shadow | Select menus, chart tooltips, the menu under your initials, the search results and the Move list, which open over panels and dialogs |
| Short messages | As today: white, a light grey outline, near-black text | The floating panel color, a `#263236` outline, the light grey text | |
| Lines | `#E6ECEE` | `#263236` | Table rows, chart grid lines |
| Primary button | Sea Green `#06D6A0`, Midnight text | The same | "Add deal", "Save" |
| Secondary button | White with a `#CDD8DB` outline, Midnight text | The panel color with a `#3A474C` outline, the light grey text | "Cancel", "Edit" |
| Danger button | Deep Raspberry `#D62C55`, white text (4.8:1), 600 weight | The same | Delete in dialogs (decision 16) |
| Links, focus rings, information | Cerulean `#118AB2` | Light Cerulean `#4CB5DA` (7.2:1 on panels, 7.9:1 on the page) | Focus ring 2px |
| Late deals, overdue follow-ups, errors | Raspberry, darkened to `#D62C55` for small text | Raspberry, lightened to `#F4708F` for small text (6.1:1 on panels, 6.7:1 on the page) | Badges filled with Raspberry ("Late", the Overdue count) use deep Raspberry `#D62C55` with white text in both modes (decision 16) |
| Navigation rail | Midnight `#073B4C`, Sea Mist `#CDD8DB` text | Near-black `#0A0E10`, Sea Mist text (13.3:1) | The current section in Sea Green with Midnight text. The top bar and the sections menu, in the phone and tablet layouts, are the same |
| Sea Green for text | Dark `#037A5B` (5.3:1 on white) | Light `#5FE5BF` (10.8:1 on panels) | Positive change |
| Marigold for text | Dark `#8F6200` (5.4:1 on white) | Light `#FFD27A` (11.9:1 on panels) | |
| Coral for text | Dark `#B4532F` (5.0:1 on white) | Light `#F9A68C` (8.7:1 on panels) | |
| Muted | `#9DB0B6` | The same | Checkbox outlines, the Lost stage, arrows |
| Raspberry tint | `#FDE7EC` with `#C8284E` text (4.6:1) | `#3B1A22` with `#F4708F` text (5.6:1) | The form error box and the "biggest drop" chip (decision 16) |
| Tooltips, the chosen status filter, and the stage on screen in a phone's strip | Midnight with white text | Sea Mist with black text (14.4:1) | |
| Initials circles | Cerulean tint `#DDF0F7` with Cerulean-dark `#0B6383` (5.7:1) | `#132F3A` with light Cerulean `#4CB5DA` (6.0:1) | The initials button, the menu and the "Added by" chips: the Cerulean tint with the links' color |
| The chosen theme | Sea Green tint `#D9F8EE` with dark Sea Green text (4.7:1), on a track of the page color | `#10332A` with light Sea Green text (8.8:1), on a track of the page color | The Customer badge's colors |
| The sign-in screen's left side, or the whole screen in the phone layout | Midnight with white text and Sea Mist captions | Near-black `#0A0E10`, the same text | As the navigation rail |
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

Plain business English, in sentence case: "Add deal", "Log activity", "Mark done", "No organization", "Sign in", "Sign out". Short labels, no jargon, and no exclamation marks. Dates are shown as "12 Dec 2026", and in recent activity as "2 hours ago" for the last day.

## Accessibility

Every control can be reached and used with the keyboard, with a visible Cerulean focus ring (light Cerulean in dark mode), the sign-in form, the search results, the menu under your initials, the phone's sections menu and the Move list included. Icon buttons, and the initials button, have labels for screen readers. Text meets WCAG AA contrast (4.5:1, or 3:1 for large text) in both modes. Late and overdue are shown with a word ("Late", "Overdue"), not just with color. In the phone and tablet layouts, everything that can be done by dragging, apart from changing a deal's place within its stage, can also be done with a tap.
