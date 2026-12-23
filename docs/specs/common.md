# Spec: common to every section

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Decisions

### Decision 23: Several people changing the same data

Several people work on the same records, and pages don't update live. Someone can look at a deal that a teammate has just changed, or two people can edit it at once.

*Decided:* a page fetches its data again each time it opens, and each time its browser tab comes back into focus, so teammates' changes show without a refresh. Nothing updates while you look at a page. If two people save changes to the same record, the last save wins, with no warning: the team is small, and each record page shows who changed it last. A record a teammate has deleted shows "Not found" when its page next loads, as after any delete. If fetching a page's data again fails for any other reason (the backend or the connection is down for a moment), the page keeps what it showed, and anything typed in an open form, with "Couldn't load" above it until a fetch works again.

### Decision 25: Tables that don't fit

The Deals table has eight columns and needs about 1,130px. A phone could show each record as a card, keep only two or three columns, or keep the whole table and scroll it sideways.

*Decided:* the whole table, with every column, on every screen. Where the columns don't fit, the table scrolls sideways and the Name column stays in place at the left, so it's always clear which record a row is. The person picked this from a drawing of the table with and without the Name column staying in place.

## Records

All four kinds of record have an id, the times they were added and last changed, and who added and last changed them (see ["Who added what"](sign-in.md#who-added-what)). Required fields are checked by the frontend form and again by the backend (which replies 422 with a message for each field, written for people). They're checked only when a record is added or edited. The form and the backend accept the same values, so the form never refuses what the backend would take, such as an email address with an accent (`josé@example.com`).

## Search, sort and filter

Each table has a search box that filters its rows as you type, matching any part of the text, ignoring upper and lower case, in the columns that each area file lists under Table. Clicking a column heading sorts by that column, clicking again reverses it, and an arrow shows which column and direction. The data is small, so searching and sorting happen in the browser. The search on every page, which finds records across the tables, is described in ["Search"](search.md).

Clicking a row's name opens its page. Each row ends with edit and delete buttons (icons, with a tooltip and an accessible label).

Where a table's columns don't fit the window, it scrolls sideways inside its panel, and the Name column, its heading included, stays in place while the others slide past it (decision 25). Moving through the table with the keyboard never leaves the focus hidden behind the Name column. Searching, sorting by a heading, the status filter and the row's buttons work the same in every layout.

## Record pages

Each page has its own address (`/organizations/12`, and so on), so a refresh stays on it. Each record page shows who added the record and who last changed it (see ["Who added what"](sign-in.md#who-added-what)). A record that doesn't exist, or an address that can't be an id (`/deals/abc`), shows "Not found" with a link back to its table. So does going Back to the page of a record that has just been deleted.

In the phone layout the page is one column: the details, then the linked contacts and deals, then the timeline. In the tablet layout the details sit beside the rest, as on a computer.

## Dialogs

Forms and delete confirmations open in dialogs, so a page never loses its place. Escape, Cancel or the close button closes one. Dates are picked with the device's own date picker.

In the phone and tablet layouts, a dialog that doesn't fit the window, or the part of it above the device's keyboard, keeps its title and its buttons in view while the fields between them scroll. In the phone layout it takes the window's full width, less a small margin, and fields that sit side by side on a computer go one under another.

## Deleting

Deleting always asks first, in a dialog that names the record and says what will happen to the linked records, with how many there are. The backend works out the counts (`GET /api/{records}/{id}/delete-preview`). Lines with a count of zero are left out. The delete happens in one transaction, in code rather than through database cascades, so the rules are easy to read and test.

Each area file lists what deleting one of its records does, under Deleting.

The dialog says, for example: "Delete Lakeside Cardiac Rehab? This also deletes 2 deals and 9 activities. 3 contacts will be kept, with no organization." The button reads "Delete organization", in Raspberry.

A record left unlinked shows "No organization" or "No contact" in grey italics wherever the link would be. When it's next edited, the form shows the empty field as required, and it can't be saved until one is chosen.

## Empty states

With no data, as after `npm run clear`, every screen still works and says what to do next, with a button to do it.

- Tables: "No organizations yet" and an "Add organization" button. When a search finds nothing, in a table or in the search on every page: "No matches for 'xyz'".
- Pipeline: each column shows "No deals" and its add button. The figures show `$0 USD`.
- Dashboard: the figures show `$0 USD` or 0, charts show their axes with zero values and a short note ("No deals won in the last six months"), and the lists say "No follow-ups due" and "No activity yet".
- Record pages: "No contacts yet", "No deals yet", "No activity yet".

## Errors and messages

- A successful add, edit, delete, move or "mark done" shows a short message at the bottom right that goes after four seconds, such as "Deal added". In the phone layout it runs across the bottom instead, and never covers a dialog's buttons.
- A form shows each problem below its field, in Raspberry, and keeps what was typed.
- If the backend can't be reached or replies with an error, a message says "Couldn't save. Check your connection and try again.", and nothing pretends to have saved. A page whose data can't be fetched says "Couldn't load", under its header row, so the search box and your initials are still there. A page fetching its data again keeps what it already showed, and any open form, with "Couldn't load" above it (decision 23).
- If the backend refuses a request because you're no longer signed in (401), the sign-in screen takes the page's place instead of an error message (see ["Signing in"](sign-in.md#signing-in)).
- Logging an activity on a deal or contact that was deleted elsewhere says to refresh the page.
- No errors or warnings in the browser's console during normal use.
