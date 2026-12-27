# Plan: phone and tablet layouts

How `intent.md` gets built. The spec already describes the result: [`screen-sizes.md`](../../specs/screen-sizes.md) for the three layouts, and the "On phones and tablets" parts of [`design.md`](../../specs/design.md#on-phones-and-tablets), [`dashboard.md`](../../specs/dashboard.md#on-phones-and-tablets), [`pipeline.md`](../../specs/pipeline.md#on-a-phone), [`common.md`](../../specs/common.md), [`search.md`](../../specs/search.md#search-box) and [`sign-in.md`](../../specs/sign-in.md#signing-in). The look is mockup 2, Top bar. Where this plan and the spec differ, the spec wins.

**The approach.** One app and one set of pages. The computer layout stays the starting point, and two things sit on top of it:

- **Styles do most of the work.** Every phone and tablet rule goes in new stylesheets, inside a rule that only applies under 1280px, so a computer window never sees them.
- **A small hook, `useLayout()`, says "phone", "tablet" or "computer"** from the window's width. A component asks it only where a layout needs different parts, not just a different look: the bar, the search icon, the Move button, and the phone's stage picker.

No new library, and nothing in `backend/` changes.

## Files that change

All paths are under `frontend/src/` unless they start with another folder. Each component's test file, beside it, changes with it.

### New

| File | What it's for |
|---|---|
| `lib/layout.ts` | `useLayout()`, and the widths where the layout changes: 744, 1100 and 1280 |
| `lib/visibleArea.ts` | How much of the window the device's keyboard leaves in view, so a dialog can fit in it |
| `components/TopBar.tsx` | The dark bar: menu button and "Accountable" on a phone, the "A" mark and five sections on a tablet, then the search and your initials |
| `components/SectionsMenu.tsx` | The phone's sections menu, on the Radix dialog the app already uses |
| `components/TapDetails.tsx` | The small panel that a tap opens where a mouse would hover (funnel bars and column totals) |
| `crm/search/BarSearch.tsx` | The search on the bar: the icon, the box it opens across the bar, and its cross |
| `crm/search/searchText.tsx` | Keeps the text you typed when the search moves between the bar and the page's header |
| `crm/pipeline/MoveButton.tsx` | The Move button and its list of stages |
| `crm/pipeline/StagePicker.tsx` | The phone's eight stage chips, four to a row |
| `crm/pipeline/useStageOnScreen.ts` | Which stage a phone shows: read from the swipe, set by a tap on a chip, and remembered for Back |
| `styles/top-bar.css` | The bar, the sections menu and the search on the bar |
| `styles/small-screens.css` | Everything else that differs under 1280px, in the order of `global.css` |
| `crm/dashboard/useHideOnTapElsewhere.ts` | Hides a chart's figure on a tap elsewhere, for both charts (Risk 9) |
| `test/layout.ts`, `test/visibleArea.ts`, `test/deals.ts` | Set the window's width, and how much of it the keyboard leaves in view, in a unit test; and make a deal for one |
| `e2e/touch.ts` | The four test sizes, and a finger: swipe, press and hold, and "is this 44px to tap" |
| `e2e/small-screens.spec.ts`, `top-bar.spec.ts`, `tables-touch.spec.ts`, `records-touch.spec.ts`, `pipeline-touch.spec.ts`, `dashboard-touch.spec.ts`, `layout-change.spec.ts` | The end-to-end tests at phone and tablet sizes (see "Proof") |
| `e2e/webkit.config.ts` | Playwright's settings for the run in WebKit, so `playwright.config.ts` and `npm run check` don't change. It was in this folder's `screens/` until Deploy, when it moved so that later changes can run it, as `npm run test:webkit` |
| `docs/changes/adptive-view/screens/compare.mjs` | Takes the computer layout's screenshots from the code before this change and from the branch, and compares every pixel |

### Changed

| File | What changes |
|---|---|
| `components/Shell.tsx` | The rail or the bar, by layout. The page beside it stays exactly where it is, so switching never restarts it |
| `components/Rail.tsx` | Shares its "which section is current" check with the bar and the menu. The rail itself doesn't change |
| `components/PageHeader.tsx` | Leaves out the search and initials when the bar has them, and marks record pages, whose buttons go under the title on a phone |
| `components/DataTable.tsx` | Knows when it has been scrolled sideways (for the shadow), and slides what the keyboard reaches out from behind the Name column |
| `components/Dialog.tsx` | Fits the part of the window above the keyboard, and brings the field in use out from behind the buttons |
| `crm/search/HeaderSearch.tsx` | Takes its text from `searchText.tsx` |
| `App.tsx` | Gives the shell the bar's search |
| `main.tsx` | Loads the two new stylesheets, nothing else |
| `crm/pipeline/Pipeline.tsx` | Separate mouse and touch dragging, the line under the title, and the phone's one stage at a time |
| `crm/pipeline/Column.tsx`, `DealCard.tsx` | The exact total on a tap; the Move button beside the card's own button, not inside it (Risk 4) |
| `crm/dashboard/Funnel.tsx`, `crm/funnel.ts` | Bars from 65% wide on small screens (40% on a computer), and a tap that shows a bar's details |
| `crm/dashboard/Figures.tsx` | A long figure is drawn smaller to fit |
| `crm/dashboard/RevenueChart.tsx`, `WonLostChart.tsx` | A tap shows a month's figure, and a tap elsewhere hides it |
| `styles/global.css` | The two rules for narrow windows it has today go (1180px and 1279px), replaced by the new layouts. How row lines are drawn changes under 1280px only, in `small-screens.css`, since it would move the computer layout by half a pixel |
| `styles/sign-in.css` | One column on a phone, and a smaller line on a tablet held upright, so that "follow-up" isn't split |
| `crm/pages/Contact.tsx` | A long email breaks after its "@", not inside a word: first on small screens only, then on a computer too, as the person asked on 26 Dec 2026 |
| `styles/tokens.css` | Sizes for the bar and the 44px tap area. No color changes |
| `frontend/vite.config.ts` | One test setting, so a unit test can read the two new stylesheets as text, as one already does for `tokens.css` |
| `e2e/start.spec.ts` | Its test at 1024px expects the search box in the header, which is now an icon on the bar |
| `.claude/agents/ui-check.md` | Checks a phone and a tablet size too, not only 1440×900 |
| `docs/STATUS.md` | After each phase of Build, and after each stage |
| `docs/specs/pipeline.md` | One line: where the keyboard's focus goes after a Move (Phase 4). Other area files only if a decision changes them |

### Must not change

`backend/`, `shared/`, `render.yaml`, `package.json` (apart from its check scripts, changed at Deploy), `package-lock.json`, `frontend/package.json`, `frontend/index.html`, `lib/api.ts`, `crm/queries.ts`, and in `auth/`: `session.tsx`, `config.ts`, `me.ts`, `Gate.tsx` and `SignIn.tsx`. The sign-in screen changes in its stylesheet only. The other end-to-end tests stay as they are: they run at 1440px, so if one needs editing, the computer layout has changed and the code is wrong. `record-pages.spec.ts` gains one test, for a contact's long email.

## Order of work

Four stages, kept apart, each finished before the next one starts:

| Stage | What happens in it | Who |
|---|---|---|
| [Build](#build) | The code and its tests, in six phases | The building agent |
| [Test](#test) | The finished build is checked as a whole, and the person looks at it and tries it | An agent runs the checks. The person judges |
| [Review](#review) | The branch is reviewed, and the Important findings are fixed | A different agent, in a fresh session |
| [Deploy](#deploy) | A real iPhone and iPad, then the merge | The person, with an agent for any fix and for `docs/IMPROVE.md` |

The person makes every commit. Until 24 Dec 2026, this plan had the last three stages inside its Phases 6 and 7, and the person asked for them to be separate.

## Build

Six phases. The parts every page shares come first, then each page, then the tests for the whole product. Tests are written and run with the code they prove, so they're part of Build. Each phase is a commit point, and it's finished when all of these hold:

- its own success criteria below;
- `npm run check` passes;
- `compare.mjs` finds no difference in the computer layout;
- `docs/STATUS.md` says what was done, with anything that had to differ from the chosen mockup.

The person looks at the screens once, in the Test stage, not after each phase. That was their choice on 23 Dec 2026: this time they've seen the mockups and picked one, which dark mode's first build didn't have. So the build follows mockup 2 and the spec, and the differences noted in `docs/STATUS.md` are shown to them with the screens.

**Before Phase 1:** WebKit, Safari's engine, is installed on this computer, so the build never has to stop for it. *Done on 23 Dec 2026:* it's the version our Playwright uses, and it opened today's sign-in screen at iPhone size. On another computer, or after a Playwright update, it takes `npx playwright install webkit`, then `npx playwright install-deps webkit`, which asks for a password.

### Phase 1: Groundwork, with nothing to see yet

1. `useLayout()`, its unit tests, and the unit test helper.
2. `compare.mjs`: runs the code from before the change (commit `e55f41e`, in a separate copy) and the branch side by side, on copies of one sample database with the clock fixed. It covers every page, the sign-in screen, the forms, the delete dialog, the menu and the search results, at 1280px and 1440px, in light and dark mode, with the sample data and with none.
3. `e2e/touch.ts`. Playwright can only tap, so swiping and holding go through Chrome's own developer controls. Try it on today's app first: swiping a card should pick it up, which is the fault the intent describes.

**Success criteria**

- `useLayout()` gives phone at 743px, tablet at 744px and 1279px, and computer at 1280px, and changes without a reload.
- `compare.mjs` finds no difference between two copies of today's code, and does find a change of 1px made on purpose.
- The test finger scrolls today's Deals table with a swipe, and reproduces the fault on the pipeline.
- The app looks and works as before, at every width.

### Phase 2: The frame around every page

1. The bar on a tablet, then on a phone, and the sections menu.
2. The search on the bar: the icon, the box and the cross, and the box always open from 1100px.
3. The page header without the search and initials, and a record page's buttons under its title on a phone.
4. The sign-in screen in one column on a phone.

**Success criteria**

- On a phone and a tablet, every section opens from the bar by touch, on every page, "Not found" and a loading page included, and the bar stays in view while the page scrolls.
- The sections menu closes with its cross, a tap beside it, Escape, and by itself when the window reaches 744px. The focus stays inside it while it's open and goes back to its button after.
- A search from the bar finds and opens a record, and its text survives a change of width, from 1279px to 1280px included.
- At 744px, the narrowest tablet, the sections don't touch the search icon.
- Signing in works at 375px, with nothing cut off.

### Phase 3: Tables, record pages, forms and dialogs

1. Tables: the Name column stays in place, with its shadow, and its width on a phone.
2. Record pages in one column on a phone.
3. Dialogs: the title and buttons stay in view while the fields scroll, above the keyboard too. Fields one under another on a phone.
4. The shared sizes: 44px to tap, 16px text in fields, and names that wrap. Short messages across the bottom on a phone, under an open dialog so they never cover its buttons.

**Success criteria**

- On a phone, after swiping the Deals table all the way across, every row's name is still in view, and its last column and buttons can be reached.
- Tabbing through a table that has been scrolled never puts the focus behind the Name column.
- An organization, a contact, a deal and an activity can each be added, edited and deleted by touch, on a phone and on a tablet.
- With room for only half the form, as with the keyboard open, the title, Cancel and Save are still in view, and so is the field being typed in.
- Changing the window from 390px to 844px, and from 1366px to 1024px, with a form open keeps what was typed.

### Phase 4: The pipeline

The riskiest part, so it comes after the swipe tests have proved themselves on the tables.

1. Dragging: the mouse as today, and touch only after a quarter-second hold. A swipe that starts on a card scrolls.
2. The Move button and its list. It uses the move that dragging already uses, with the top of the stage as the place.
3. The phone's one stage at a time: swiping stops on a stage, the eight chips, and the stage remembered for Back and for turning the phone.
4. The exact column total on a tap.
5. The spec's new line: after a Move, the keyboard's focus goes to the next card in that stage, or to its "Add deal" button. Without it, the focus would jump to the top of the page.

**Success criteria**

- By touch: a quick swipe that starts on a card scrolls and moves nothing, a tap opens the deal, and a hold drags the card. All three also work at 1440px on a touch screen.
- The Move button moves a deal to each of the eight stages, to the top, and the stage rules apply (Won sets today's close date, Lost records where it was lost).
- A deal moved either way is in its new place after a refresh. A move the server refuses puts the card back and says so.
- On a phone, swiping never stops between two stages, and a card can be dragged to the next stage and to one further away.
- Back from a deal returns to the stage you left, and a refresh starts at Intro Call.
- Dragging with the mouse and the keyboard passes today's pipeline tests, with no edits to them.

### Phase 5: The dashboard

1. The figures, one to a line on a phone, and never broken.
2. The funnel's two-line bars and their details on a tap.
3. The charts at small widths, and their figures on a tap.
4. Follow-ups and recent activity, in the order and the columns the spec gives each layout.

**Success criteria**

- No figure breaks across lines at 375px, 744px, 820px and 1180px, with `$1,250,000` and with `$100,000,000`.
- Every funnel label fits inside its bar at 375px, with the sample data and with no data.
- A tap on a bar shows its details with "Open the pipeline", which opens it. A tap on each chart shows that month's figure. A tap elsewhere closes them. With a mouse, hovering and clicking work as today.
- A follow-up can be marked done by touch.
- The parts are in the spec's order in every layout, and change at 744px and 1100px.

### Phase 6: Tests and tools for the whole product

1. Fill the gaps in the end-to-end tests: every screen, every form, every menu, at all four sizes.
2. Update `ui-check` to cover a phone, a tablet and a computer.
3. Write the settings for the run in WebKit.

**Success criteria**

- `small-screens.spec.ts` covers every screen, form, dialog and menu, and catches a fault of each kind planted on purpose.
- `ui-check` and the WebKit run are ready to use in the Test stage.

**Build ends here.** The next stage starts from its code.

## Test

Checks the finished build as a whole. No new features: only faults get fixed, each with a test where one can show it.

1. `npm run check` and `compare.mjs`, on the finished code.
2. `ui-check` at 390×844, 820×1180 and 1440×900, in both modes.
3. The phone and tablet tests once in WebKit. Swiping and holding can't run there, since our tests do those through Chrome's own controls. Everything else can: the layouts, taps, forms, menus and the Move button.
4. The person's look: screenshots of every screen on a phone and a tablet, in light and dark mode, beside the chosen mockup, with the differences noted during the build.
5. The person goes through the app at those sizes in Chrome, with the list under "By hand" below.

Their verdict on 4 and 5 goes in `docs/STATUS.md`. What they want changed is changed before the review.

**Success criteria**

- Overall success criteria 1 to 9 are all met, each with its proof from the table at the end.
- The WebKit run has no failure left, and `docs/STATUS.md` says what it found.
- The person has said yes to how it looks and works.

## Review

By a different agent from the one that built it, in a fresh session.

1. The `reviewer` subagent reviews the branch against `main` with `docs/REVIEW.md`. It only reports.
2. The Important findings are fixed, then `npm run check` and `compare.mjs` run again. If a fix changes how something looks, the person sees it again.

**Success criteria**

- No Important finding is left.
- `npm run check` passes and `compare.mjs` finds no difference, on the code with the fixes (since 26 Dec 2026, none but a contact's long email).

## Deploy

A real iPhone and iPad, then the merge. It only starts once Review is finished, because the whole team sees the branch while it's on Render.

1. The person pushes the branch to their GitHub fork and points Render at it.
2. They go through the list under "By hand" below, in Safari, on a record made for the purpose, and delete it afterwards.
3. Anything wrong is fixed on the branch, with a test if Chrome can show the fault, and tried again. Render can go back to `main` at any time, since the database doesn't change.
4. `docs/IMPROVE.md`, then the merge, and Render goes back to `main`.

**Success criteria**

- Overall success criterion 10: the person's verdict on both devices is in `docs/STATUS.md`. (On 27 Dec 2026 they decided that the iPhone alone was enough.)
- After the merge, Render runs `main`, and the test record is gone.

## Risks

1. **Safari isn't Chrome, and it's only tried at the very end.** The most likely surprises: the keyboard not opening when the search icon is tapped, date fields wider than their column, Safari's own menu on a long press, and the swipe between stages. *What we do:* use only what Safari 16.4 and later supports, which is what the app is already built for. Put the focus in the search box inside the tap itself, as iPhones require. Turn off Safari's long-press menu and text selection on cards. The WebKit run in the Test stage catches some of the rest, but not swiping or holding, which only the real devices can prove.
2. **A finger both scrolls and drags.** Today a card takes over every touch. *What we do:* replace the library's single pointer sensor with its separate mouse and touch sensors. The touch one waits 250ms and gives up if the finger moves first, which leaves the swipe to the browser. This also changes the code behind mouse dragging, so today's drag tests have to pass unedited.
3. **Dragging across a phone fights the swipe that stops on each stage.** The board moves a little at a time while a card is held near the edge, and the browser would keep pulling it back. *What we do:* turn the stopping off while a card is held, and on again when it drops. Tested with a drag over several stages.
4. **A Move button inside a card that is itself a button.** Screen readers such as VoiceOver treat a button as one thing, so they'd never find Move. *What we do:* the two are neighbours inside one frame that looks like the card.
5. **Switching layouts could lose what's typed.** If the page restarts when the rail becomes the bar, an open form is gone. A 13-inch iPad does this whenever it turns. *What we do:* only the rail and bar swap, and the page keeps its place. The search's text is kept above both. It still empties when you go to another page, as it does today.
6. **The keyboard covers a dialog's buttons on an iPhone.** Safari doesn't shrink the page when the keyboard opens. *What we do:* measure what's left in view and fit the dialog to it. Chrome can't open a real keyboard in a test, so the unit test pretends, and the real iPhone proves it.
7. **The computer layout changes by accident.** *What we do:* small-screen rules only in the new stylesheets, all limited to under 1280px, with `compare.mjs` at the end of every phase. The one shared change, how a table's row lines are drawn, goes under 1280px too if it moves a single pixel.
8. **Tests that pass when they shouldn't.** A phone browser quietly zooms out when a page is too wide, so comparing the page with the window finds nothing wrong. *What we do:* compare with the size the test asked for, and check the 44px by touching around each control rather than measuring what's drawn.
9. **Charts only listen for a moving finger.** The chart library has no tap of its own, relies on the browser imitating a mouse, and doesn't close its figure afterwards. *What we do:* hide the figure ourselves on a tap elsewhere.
10. **`npm run check` gets slower.** *What we do:* one test per size walks through all the screens, instead of one test per screen. Dark mode runs at one phone and one tablet size, since it changes colors and not sizes.
11. **The real-device test runs on the team's live address and data.** *What we do:* Deploy waits for everything else, only the person pushes and switches Render, and they use one made-up record.

12. **The person sees the screens late, so a wrong turn would be found late.** *What we do:* the mockup and the spec settle the look before the build starts, and any difference from them is written down when it happens, not at the end.

**Decided against**

- A separate mobile site, or guessing the device: decision 24 rules both out.
- `viewport-fit=cover` in `index.html`: without it, Safari keeps the page clear of the notch and rounded corners by itself.
- Keeping the computer screenshots as a permanent test: they'd fail on the next intended change of look, and on another computer's fonts. The script stays in this folder, like the mockups' one.
- Leaving out the funnel's "Value in USD" on a phone, as the mockup did: the spec keeps the computer's wording, and it fits.

## Proof

### Unit tests (Vitest)

| Test file | What it proves |
|---|---|
| `lib/layout.test.ts` | The layout at 375, 743, 744, 1099, 1100, 1279 and 1280px, and that it follows a change of width |
| `lib/visibleArea.test.ts` | The space left with the keyboard open and closed; pinching to zoom doesn't count as a keyboard; a browser that can't say is fine |
| `components/Shell.test.tsx` | The rail on a computer and the bar otherwise; text typed in a page's form survives the switch |
| `components/TopBar.test.tsx` | The five sections on a tablet, the menu button on a phone, and the current section marked, on record pages too |
| `components/SectionsMenu.test.tsx` | Full names, the current one marked; a pick goes there and closes it; the cross and Escape close it and return the focus; it closes at 744px |
| `components/PageHeader.test.tsx` | No search or initials in the header when the bar has them; a record page is marked as one |
| `components/DataTable.test.tsx` | The shadow's mark appears once scrolled and goes at the start; sorting and searching still work |
| `components/Dialog.test.tsx` | The dialog follows the space left by the keyboard, and only while it's open |
| `components/TapDetails.test.tsx` | Opens on a touch and not on a mouse click; closes on a tap elsewhere and on Escape |
| `crm/search/BarSearch.test.tsx` | The icon opens the box with the focus in it; the cross, Escape with no results, a tap elsewhere and opening a result close and empty it; the focus goes back to the icon after the cross or Escape; always open from 1100px |
| `crm/search/HeaderSearch.test.tsx` | The text is kept across a change of layout, and emptied on another page |
| `crm/pipeline/MoveButton.test.tsx` | Eight stages in order, the deal's own marked "Here now" and not pickable; a pick sends that stage and the top place; Escape sends nothing; pressing Move never opens the deal |
| `crm/pipeline/StagePicker.test.tsx` | Eight chips with their counts, the one on screen marked, and a pick asks for that stage |
| `crm/pipeline/useStageOnScreen.test.tsx` | The stage from a scroll position; a change of width doesn't lose it; Back returns to it; a fresh visit starts at Intro Call |
| `crm/pipeline/Pipeline.test.tsx` | The line under the title in each layout; no Move button on a computer; the totals change before the server replies; the card goes back when refused; the focus after a Move |
| `crm/funnel.test.ts` | Widths from 65% on small screens, and still from 40% on a computer |
| `crm/dashboard/Funnel.test.tsx` | A touch shows the details and the link; a mouse click and Enter still open the Pipeline |
| `crm/dashboard/Figures.test.tsx` | Each figure passes on its length, which sets how small it's drawn |
| `crm/dashboard/RevenueChart.test.tsx`, `WonLostChart.test.tsx` | A tap elsewhere hides the figure |
| `styles/smallScreens.test.ts` | Every rule in the two new stylesheets is limited to under 1280px |

### End-to-end tests (Playwright, in Chrome, with touch)

At 375×667, 390×844, 820×1180 and 1180×820, unless it says otherwise.

| Test file | What it proves |
|---|---|
| `small-screens.spec.ts` | On every screen, form, dialog and menu: the page isn't wider than the window, no word or number breaks across lines, nothing is cut off, everything you tap is 44px, and text in fields is 16px. With the sample data and with none, and in dark mode at 390px and 820px. Screens: sign-in, dashboard, pipeline, the three tables, a record page of each kind, "Not found" |
| `top-bar.spec.ts` | Every section opened from the bar, on a phone through the menu; the bar still in view after scrolling; a record found with the search and opened; the theme changed and signing out from the initials; the sections clear of the search icon at 744px |
| `tables-touch.spec.ts` | Each table swiped to its last column with the names still in view; sorting by tapping a heading; the table's search and the status filter; the focus never behind the Name column |
| `records-touch.spec.ts` | At 390px and 820px: add, edit and delete an organization, a contact, a deal and an activity; a required field's message; a follow-up marked done in a timeline; Save still in view in a short window |
| `pipeline-touch.spec.ts` | A swipe on a card scrolls and moves nothing; a tap opens the deal; Move to each of the eight stages; press and hold to another stage; both still there after a refresh; a refused move; swiping stops on a stage; the chips; Back and refresh; a column's exact total on a tap. Swipe, hold and tap again at 1440px |
| `dashboard-touch.spec.ts` | The order of the parts in each layout; the largest figures on one line; a funnel bar's details and its link; both charts' figures on a tap; a follow-up marked done |
| `layout-change.spec.ts` | From phone to phone on its side, tablet to its side, and across 1280px, each and back: a half-filled form and the search keep their text, the pipeline keeps its stage, and there's no reload |
| `start.spec.ts` | Changed: at 1024px the search is an icon on the bar |

Every one of these also fails on any error or warning in the browser's console, as today's do. Today's other tests stay as they are and run at 1440px.

### By script

- `compare.mjs`, at the end of every phase, and in Test and Review: the computer layout before and after, with no pixel different. Since 26 Dec 2026, "a contact" with the sample data is meant to differ, by its email alone.
- `git diff --stat main` for the files under "Must not change": empty.
- `ui-check` at three sizes, in both modes, in the Test stage. It's evidence for the person, not their verdict.
- The phone and tablet tests once in WebKit, in the Test stage, apart from swiping and holding, with the result in `docs/STATUS.md`. It isn't part of `npm run check`. Since Deploy it's `npm run test:webkit`.

### By hand

The person, in the Test stage in Chrome at phone and tablet sizes, then in Deploy on a real iPhone and iPad in Safari, in light and dark mode:

- Sign in, open every section, and search for a record.
- Add a record, checking that Save stays above the keyboard and that nothing zooms in, then edit it.
- Turn the device with a form half filled in.
- With the phone on its side, check that nothing is under the notch and that you can still scroll to everything. Pinch to zoom in and out. No test covers these.
- Swipe the Deals table all the way across.
- On the pipeline: swipe starting on a card, move a deal with Move, then with press and hold, and refresh.
- Tap a funnel bar and a chart. With VoiceOver on, opening a funnel bar should lead to the Pipeline.
- Delete the record, and sign out.

### The overall success criteria

| Criterion in `intent.md` | Where | Proved by |
|---|---|---|
| 1. No page scrolls sideways, nothing cut off or broken | Phases 2 to 5 | `small-screens.spec.ts`, `ui-check` |
| 2. Every action works by touch | Phases 2 to 5 | `top-bar`, `tables-touch`, `records-touch`, `pipeline-touch` and `dashboard-touch.spec.ts` |
| 3. The names stay in view in a table | Phase 3 | `tables-touch.spec.ts` |
| 4. The pipeline by touch | Phase 4 | `pipeline-touch.spec.ts` |
| 5. 44px to tap, and no zooming in | Phases 2 to 5 | `small-screens.spec.ts`, and by hand on the iPhone |
| 6. Turning the device loses nothing | Phases 2 to 4 | `layout-change.spec.ts`, `Shell.test.tsx`, and by hand |
| 7. The computer layout is the same, but for a contact's long email | Every phase | `compare.mjs`, today's tests unedited, and `record-pages.spec.ts` for the email |
| 8. No change to the backend or to signing in | Every phase | The `git diff` above |
| 9. `npm run check` passes, with a clean console | Every phase | `npm run check` |
| 10. The person's verdict on real devices (the iPhone only, by their decision) | Deploy | Their words in `docs/STATUS.md` |
