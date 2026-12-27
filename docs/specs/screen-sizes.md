# Spec: Screen sizes and touch

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Decisions

### Decision 24: Which layout a window gets

Accountable has a phone, a tablet and a computer layout. It could pick one by asking what device it's on, or by the room it has. An iPad is anywhere from 744px to 1376px wide, depending on the model and which way it's held, and its window can share the screen with another app.

*Decided:* the width of the window picks the layout, and nothing else does. The tablet layout starts at 744px because that's the narrowest iPad, an iPad mini held upright. So a narrow window on a computer gets a smaller layout, a phone on its side gets the tablet layout, and a 13-inch iPad on its side gets the computer layout.

### Decision 27: What hovering shows, by touch

A finger can't hover, and some details only show when the mouse does.

*Decided:* a tap shows them, on any touch screen, whatever its width:

| With a mouse | By touch |
|---|---|
| Hovering over a chart shows the exact figure | Tapping a point or a bar shows it |
| Hovering over a funnel bar shows its details, and clicking it opens the Pipeline | Tapping a bar shows its details, with an "Open the pipeline" link under them |
| Hovering over a column's short total on the pipeline (`$12.4k USD`) shows the exact one, and over a stage in the strip, its full name | Tapping the total shows the exact one. A stage's full name is in its column's heading |
| Hovering over a name that's cut short shows it in full | In the phone and tablet layouts, names wrap onto another line and are never cut short |
| Hovering over a section shows its full name, and over your initials, your shown name | A phone's sections menu spells the names in full, and on a tablet each page's title does. The menu under your initials shows your name |
| Hovering over an edit or delete icon says what it does | Tapping it opens a dialog that says what it does, and nothing changes until you confirm |

A tap anywhere else closes what a tap opened.

## The three layouts

| Layout | Width of the window | Typically |
|---|---|---|
| **Phone** | Under 744px, down to 375px | An iPhone held upright |
| **Tablet** | 744px to 1279px | An iPad, a phone on its side, a small window on a computer |
| **Computer** | 1280px and up | A laptop or desktop |

It's one app, with the same addresses, pages and data in every layout. Everything a person can do in one, they can do in the others. The rest of the spec describes the computer layout unless it says otherwise, and the other two differ from it like this:

| Part | Phone | Tablet |
|---|---|---|
| [Navigation](#navigation-on-phones-and-tablets) | A bar across the top in place of the rail, with the five sections behind a menu button | The same bar, with the five sections on it |
| Page header | The title and the page's buttons. The search and your initials are on the bar | The same |
| [Sign-in screen](sign-in.md#signing-in) | One column, with the form the full width | Split in two, as on a computer |
| [Dashboard](dashboard.md#on-phones-and-tablets) | One column | As on a computer, with recent activity under the follow-ups in a window under 1100px |
| [Tables](common.md#search-sort-and-filter) | Every column, scrolling sideways, with the names staying in place | The same, where the columns don't fit |
| [Record pages](common.md#record-pages) | One column | The details beside the rest, as on a computer |
| [Pipeline](pipeline.md#on-a-phone) | One stage at a time | The board, showing the columns that fit |
| [Moving a deal](pipeline.md#moving-a-deal-by-touch) | A Move button on each card, or press and hold | The same |
| [Dialogs](common.md#dialogs) | The full width, less a small margin, with fields one under another | As on a computer |

- The tablet layout changes in two ways at 1100px, a width that most iPads reach on their side. From there up, the search box is always open on the bar, and the dashboard's follow-ups and recent activity sit side by side.
- No page scrolls sideways as a whole. Only the tables and the pipeline do, inside their own area.
- No figure, word or label is cut off, covered, or broken in the middle: `$54,000` is never split across two lines.
- Changing the window's width, or turning the device, switches the layout at once, without a reload. An open dialog stays open, with what you typed.
- In a short window, such as a phone on its side, everything can still be reached by scrolling, the navigation included.
- Nothing sits under an iPhone's notch, its rounded corners or the bar at the foot of its screen.
- The mouse, the keyboard, and light and dark mode work in every layout.

## Navigation on phones and tablets

In both layouts a bar across the top takes the rail's place. It's on every page, "Not found" and a page that's still loading included, and stays in view as the page scrolls. The sign-in screen has none. It holds the five sections, the [search](search.md#search-box) and the [menu under your initials](sign-in.md#the-menu). How it looks is under ["On phones and tablets"](design.md#on-phones-and-tablets).

- **On a tablet** the five sections are on the bar, with the rail's short labels (Dashboard, Orgs, Contacts, Deals, Pipeline), so each is one tap away.
- **On a phone** they're in the sections menu. A button at the left end of the bar, with the accessible label "Sections", opens it over the page, with the five full names and the current one marked. Tapping a section goes there and closes the menu. The cross, a tap on the page beside it, or Escape closes it and goes nowhere.
- While the sections menu is open, the page behind it doesn't scroll, and the keyboard's focus stays inside it. When it closes, the focus goes back to its button. If the window becomes wide enough for the tablet layout, it closes by itself.

## Touch

- In the phone and tablet layouts, everything you tap is at least 44px high to tap, even where what's drawn is smaller: buttons, fields, checkboxes, menu items, column headings and links, the names that open a record and the "A" mark on a tablet's bar included. Only links inside a line of text aren't.
- Text in fields is 16px in the phone and tablet layouts, since Safari on an iPhone zooms in on a field with smaller text. Pinching to zoom is never turned off.
- A swipe scrolls, wherever it starts. It never opens, moves or changes anything.
- With the device's keyboard open, the field you're typing in stays in view, and so do a dialog's buttons.
- It has to work in Safari on iPhones and iPads, which the team uses, and in Chrome. Android phones and tablets get the same layouts, but they aren't tried by hand. How each is checked is under ["Testing"](platform.md#testing).
