# Intent: phone and tablet layouts

## Intent

Make Accountable work well on phones and tablets, with everything it does on a computer. Today it has one layout, made for a laptop or desktop screen. This change adds a phone layout and a tablet layout, and makes touch work properly. It changes how pages are laid out and how they respond to a finger, and nothing about what Accountable stores, who can use it or how it's secured.

## Problem

The team shares Accountable on the web, so anyone can open it on their phone or iPad, such as after a visit to a clinic. The spec only promises a layout for 1280px wide and up, usable at 1024px. We opened today's app at phone and tablet sizes on 23 Dec 2026:

- **On a phone (390px wide) it's close to unusable.** The navigation rail takes 84px of the width. The search box covers the page's title, and "Add deal" and the initials button run off the right edge. The dashboard's figures break into one digit per line. The sign-in screen is cut off on both sides.
- **On an upright iPad (820px) it works, but it's cramped.** The dashboard's money figures break in the middle of a number (`$54,00` then `0`), and a deal's title wraps onto three lines beside its buttons.
- **Tables don't fit.** Deals has eight columns and needs about 1,130px. A phone shows two of them, and an upright iPad about five.
- **Swiping the pipeline doesn't scroll it.** A finger on a card picks the card up straight away, so the board only scrolls from the gaps and headings. This happens on every touch screen, whatever its size.
- **Things are small to tap.** Most buttons, fields and links are under 44px high, the size Apple recommends for a finger. Some details, such as a chart's exact figures, only show when a mouse hovers.

## Proposed outcome

Everything a person can do in Accountable on a computer, they can do on a phone and on a tablet: sign in, search, see the dashboard, add, edit and delete every kind of record, log activities, mark follow-ups done, move deals, change the theme and sign out.

- **Three layouts, chosen by the width of the window**, not by guessing the device: phone, tablet and computer. The tablet layout covers iPads upright and on their side, up to 1279px. From 1280px up, it's today's layout. A narrow window on a computer gets the smaller layouts too. Phone becomes tablet at 744px, the width of the narrowest iPad.
- **Navigation, page header and dashboard** are arranged for each size, as in mockup 2, Top bar, which the person chose from three on 23 Dec 2026. A dark bar across the top takes the rail's place, with the search and your initials on it. A phone opens the five sections from a menu button, and a tablet has them on the bar. The dashboard keeps the computer's order, in one column on a phone.
- **Tables** (Organizations, Contacts, Deals) stay full tables on every size, with every column. Where the columns don't fit, the table scrolls sideways inside its panel, and the **Name column stays in place** while the others slide past it. Sorting by tapping a heading, the tables' own search, the status filter and each row's buttons all stay.
- **Pipeline on a phone** shows one stage at a time, and you swipe between stages. **On a tablet** it's the board, several columns at once.
- **Moving a deal by touch:** on phones and tablets, each card has a **Move** button that lists the stages. Picking one moves the deal to the top of that stage, as changing the stage in the deal form does, and follows the same stage rules. Pressing and holding a card drags it, on any touch screen. A quick swipe always scrolls, and a tap opens the deal.
- **Forms and dialogs** fit the screen, with their buttons in reach while the keyboard is open.
- **Whatever shows on hover** can also be reached by touch.

## Constraints

- **Security stays exactly as it is:** signing in, sessions, the token checks, who can do what, which addresses the app answers to, and the Supabase settings.
- **No change to the backend, the API, the database or the business rules.** The Move button uses the route that dragging already uses.
- **The computer layout doesn't change.** At 1280px and wider, every page looks as it does today, in light and dark mode, and the mouse and keyboard work as today. One exception, which the person asked for on 26 Dec 2026: on a contact's page, an email too long for its line goes on after its "@" instead of breaking inside a word.
- **One app:** the same address and the same pages for every size, not a separate mobile site.
- **It follows the brand and the spec:** the same colors, fonts and tone, in light and dark mode, and the accessibility rules in `docs/specs/design.md`, keyboard use included.
- **iPhones and iPads, in Safari,** are what the team uses, so the layouts have to work there, from 375px wide up. The automatic tests run in Chrome, so Safari is checked by hand.
- **The technology in `docs/TECH_STACK.md`.**

## Not in this change

- An app from the App Store, an icon installed on the home screen, working offline, or push notifications.
- Trying it on Android by hand. Android phones and tablets get the same layouts, but nobody on the team uses one.
- Phone features such as tapping a number to call, using the camera, or location.
- New CRM features, or fewer features on a phone.
- A new look for the computer layout.
- Any change to security, accounts, permissions or data.

## Success criteria

1. At 375px, 390px, 820px and 1180px wide, no page scrolls sideways as a whole, and nothing is cut off, overlapping or broken in the middle of a number. Only tables and the pipeline scroll sideways, inside their own area. This holds for the sign-in screen, dashboard, pipeline, three tables, a record page of each kind, "Not found", and every form, dialog and menu, in light and dark mode, with the sample data and with no data.
2. Every action in the spec can be done by touch at phone and tablet sizes, with no mouse or physical keyboard.
3. On a phone, swiping a table across keeps each row's name in view, and every column can be reached.
4. On the pipeline, by touch: a swipe that starts on a card scrolls and never moves the deal; the Move button moves a deal to any of the eight stages; press and hold drags a card. A moved deal is still in its new place after a refresh.
5. On phones and tablets, buttons, form fields and menu items are at least 44px high to tap, and tapping a field doesn't make Safari zoom in.
6. Turning the device on its side, or changing the window's width, switches the layout without a reload and without losing anything typed in an open form.
7. At 1280px and 1440px wide, screenshots of every page from before and after the change match, in light and dark mode, apart from a contact's long email (the exception under Constraints).
8. No file in `backend/` changes, and neither does the code that signs people in and keeps their session. The sign-in screen changes only in its layout.
9. `npm run check` passes, with new end-to-end tests at phone and tablet sizes, and there are no errors in the browser's console.
10. Before the merge, the person has used it on a real iPhone and a real iPad, in Safari, and their verdict is in `docs/STATUS.md`. On 27 Dec 2026 they tried it on the iPhone only, and decided that was enough to merge.

### How the real-device test works

A phone can't open the local app, which only answers on its own computer, and that stays so. The person chose to test at the team's own Render address, by pointing it at this branch before the merge. That means:

- It goes up only once every other criterion here is met, because the whole team sees the unmerged version while it's there.
- It runs on the team's real data. Test on a record made for the purpose, and delete it afterwards.
- With no change to the database, the address can go back to `main` at any time.
- Accountable is already running on Render, so there's nothing new to set up there: only the branch it runs changes for the test, and changes back if the verdict is no.
