# Spec: Search

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Decisions

### Decision 22: What the search finds

The search box could look through every field, or only names, and a common word could match a long list.

*Decided:* it finds organizations, contacts and deals by part of their name, and nothing else (not emails, notes or activities), so it's clear why each result is there. It shows up to five of each kind, the closest first, with how many there are in all, so typing more narrows a long list. It runs on the backend, so it searches every record, and it works the same on SQLite and Postgres.

## Search box

- In every page's header, "Not found" included, on the right of the title row, before the page's own buttons: a search box with a Lucide search icon and the placeholder "Search orgs, contacts, deals". Its accessible label is "Search organizations, contacts and deals". How it looks is under ["Layout"](design.md#layout).
- In the phone and tablet layouts, the search is on the bar at the top of every page, and finds the same things in the same way. In a window 1100px wide or more, the box is always there. In a narrower one it's an icon, with the same accessible label:
  - Tapping the icon opens the box across the whole bar, ready to type in, with a cross at its end, labelled "Close search".
  - The cross, a tap elsewhere on the page, opening a result, or Escape when no results are showing closes the box and empties it. After the cross or Escape, the focus goes back to the icon.
  - Turning the device or changing the window's width keeps what you typed.
  - On a phone, the results take the window's full width, less a small margin, and scroll when they don't fit above the device's keyboard.
- Results open in a floating panel under the box as you type, from the first letter, after a short pause. Spaces at either end are ignored, and text that's only spaces shows nothing.
- A name matches when the text appears anywhere in it, ignoring upper and lower case, accented letters included: "LAKE" finds "Lakeside Cardiac Rehab" and "JOSÉ" finds "José". Accents still count, as in the tables' own search, so "jose" doesn't find "José". `%` and `_` are ordinary characters, so "50%" finds only names with "50%" in them.
- The results are grouped as Organizations, Contacts and Deals, in that order, each heading with the kind on the left and its count on the right. A group with no matches is left out. Each group lists up to five, the closest first: names that start with the text, then names that have it further in, each from A to Z.
- Each result shows the kind's Lucide icon in a small rounded square (Building2 for an organization, User for a contact, CircleDollarSign for a deal), then its name, with the part that matched in bold, and under it, in secondary text: an organization's industry; a contact's organization; a deal's organization and stage. A missing link shows "No organization". The chosen result sits on the soft surface.
- Clicking a result, or pressing Enter on it, opens its page, empties the box and closes the results.
- The down and up arrows move through the results, Enter opens the one chosen, and Escape closes the results and keeps the text. The results close when the focus leaves the box or you click elsewhere. Screen readers hear the box as a combobox, and the number of results.
- While typing pauses, and until the new search's results arrive, the last search's results stay in view, so the panel doesn't flash empty, but none is chosen: the arrows and Enter do nothing, and screen readers hear nothing until the new results are in.
- Nothing found: "No matches for 'xyz'", as in the tables. If the search can't be fetched: "Couldn't search".
- Each search asks the backend again, so it finds what teammates have just added.
- The tables keep their own search boxes, which filter their rows (see ["Search, sort and filter"](common.md#search-sort-and-filter)).

## API

| Method and path | Purpose |
|---|---|
| `GET /api/search?q=` | Up to five organizations, contacts and deals whose names contain `q`, closest first, each with the line shown under it, and each kind's total. An empty `q`, or one longer than any name can be (200 characters), finds nothing |

What's searched for names contacts and deals, so it never goes in the server's logs: in Supabase mode, Uvicorn runs without its access log, which would write each request's address with its query (see ["Running on Render"](platform.md#running-on-render)).
