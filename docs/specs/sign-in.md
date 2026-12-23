# Spec: Sign-in and people

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Decisions

### Decision 19: Checking the sign-in token

The backend checks the token on every request. It can check it by itself, with the public keys Supabase signs tokens with, or it can ask Supabase about every token.

*Decided:* the backend checks the token's signature and expiry by itself, with Supabase's public signing keys, which it fetches from Supabase and keeps for an hour, fetching them again for a key it doesn't have, at most once every 10 seconds (see API). Requests stay fast and don't wait on Supabase. The cost: someone removed in Supabase's dashboard can't sign in again, but a session they already have open keeps working until its token runs out, which is an hour at most with Supabase's usual settings.

### Decision 20: Where people's names come from

People live in Supabase, but Accountable shows who added each record. A record added by someone else needs that person's name, and the token of the person looking at it carries only their own.

*Decided:* Accountable keeps its own `people` table, with each person's id from Supabase, their email and their display name, saved from their token each time they use Accountable. Records point to the person by id. A display name changed in Supabase's dashboard shows on every record that person added once they next use Accountable, within the hour as their token renews. Someone removed from Supabase keeps their row, so their records still show their name.

### Decision 21: Where "who added it" shows

*Decided:* each record page shows who added the record and who last changed it, and timelines and recent activity show who added each activity. The tables, pipeline cards and follow-up cards leave it out, since they're already full.

## Signing in

- Signed out, every page shows the sign-in screen in its place, at the page's own address, and every API route refuses with 401, apart from local mode's sign-in route. After signing in, the page at that address opens, so a link to `/deals/12` opened while signed out leads to that deal once you've signed in.
- The sign-in screen has no rail and no page header. It's split in two (see ["Layout"](design.md#layout)): on the left, the "A" mark and "Accountable", with the line "Every customer, deal and follow-up, in one place."; on the right, a panel headed "Sign in", with a form of Email, Password and a "Sign in" button (primary). Enter in either field signs in. Under the button: "No account, or forgot your password? Ask whoever set up Accountable for your team." There's no sign-up page and no password reset. In the phone layout the screen is one column, all in the left side's color: the "A" mark and "Accountable", then the panel, as wide as the window less a small margin, and in local mode the list of teammates below it. It leaves out the line "Every customer, deal and follow-up, in one place."
- While it waits, the button reads "Signing in…" and can't be pressed again. Problems show on the form, in Raspberry, as on other forms, and what was typed is kept:
  - An empty field: "Enter your email", "Enter your password".
  - A wrong password, or an email with no account: "Wrong email or password". It's the same message for both, so the screen never tells anyone which emails have an account.
  - Too many tries in a row (Supabase limits them): "Too many tries. Wait a few minutes and try again."
  - Supabase can't be reached: "Couldn't sign in. Check your internet connection and try again."
- In Supabase mode, the browser signs in with Supabase Auth directly, with the email and password, and holds only Supabase's publishable key. It sends the token it gets to the backend with every request. The backend checks the token (decision 19) and takes the person from it, never from anything else in the request.
- Signed in, you stay signed in on that browser, through refreshes and restarts of Accountable or the computer, until you sign out. Signing in or out in one tab does the same in that browser's other tabs.
- If the backend refuses a request because the session has ended (you signed out in another tab, or you were removed in Supabase and your token ran out), the sign-in screen takes the page's place. Anything typed in an open form is lost. After signing in again, the same page opens.
- If someone else signs in on that browser, in another tab, every tab switches to them: the page forgets everything it had loaded, open forms included, and opens again once it knows who they are, so nothing shows or saves as the person before. A request the person before sent is never sent again as the new person, and its refusal never signs the new person out.
- In Supabase mode, if Supabase can't be reached to renew the token, the session carries on: the page says "Couldn't load" or "Couldn't save", as when the backend can't be reached, and it works again once Supabase can be reached.
- Signing in shows no short message: the page simply opens.

## The menu

- At the right end of every page's header, "Not found" included, after the page's own buttons, or at the right end of the bar across the top in the phone and tablet layouts: a round button showing your initials. Its tooltip is your shown name, and its accessible label "Menu for Nina Hart".
- Clicking it, or pressing Enter, Space or the down arrow on it, opens the menu under it:
  - At the top, your initials in a larger circle, with your shown name and your email beside them, as text.
  - "Theme", with three choices side by side, each an icon above its name: Light (Lucide Sun), Dark (Moon) and System (Monitor). The current one is highlighted (see ["Light and dark mode"](light-and-dark-mode.md)). Picking one switches the whole app at once, and the menu stays open, so you can see the change.
  - "Sign out", with a Lucide log-out icon.
- The menu works with the keyboard: the theme choices are a radio group, where the left and right arrows move between them and pick, and screen readers hear "Theme" and which one is chosen. Tab and Shift+Tab move between the theme choices and "Sign out", Enter or Space picks, and Escape or a click outside closes the menu and puts the focus back on the button.
- "Sign out" signs you out at once, with no question first and no short message, and shows the sign-in screen at `/`. The page forgets everything it had loaded, so the next person to sign in on that browser starts fresh. Signing in again opens the dashboard.

## People

- A person is someone who can sign in. In Supabase mode, people are added and removed, and given their display name and password, in Supabase's dashboard. Accountable has no sign-up page and no screen to manage people. Everyone can do everything.
- The backend accepts every token the Supabase project signs (decision 19), so the project must let nobody sign up: otherwise anyone with the publishable key, which is in the page, could make an account and get into the team's data. Supabase mode asks Supabase at start, and stops with a message unless its "Allow new users to sign up" setting is off, or when Supabase can't be asked. Adding people in the dashboard works with it off.
- A person's **shown name** is the display name set for them in Supabase's dashboard. Someone with no display name, or one that's only spaces, is shown by the part of their email before the @: `casey@example.com` is shown as "casey".
- Their **initials** come from the shown name: the first letter of its first word and the first letter of its last word, in capitals. Words are separated by spaces, dots, hyphens and underscores. "Nina Hart" gives "NH", "Mary Ann de la Cruz" gives "MC", "jordan.lee" gives "JL", and a name of one word gives one letter, so "casey" gives "C".
- Where a shown name doesn't fit, such as at the top of the menu, it's cut short with "…", and the full name shows in a tooltip. In the phone and tablet layouts it wraps onto another line instead, since a finger can't open a tooltip.

## Who added what

Every organization, contact, deal and activity records who added it and who last changed it, beside the times it was added and last changed (see ["Records"](common.md#records)).

- **Who added it** is the person signed in when it was added. A stage-change entry was added by whoever moved the deal.
- **Who last changed it** is whoever's action last changed its details, directly or through a rule, at the same moments as its last-changed time. Moving a deal to Won makes its main contact a customer, so the person who moved it becomes the contact's last changer. Deleting an organization leaves its contacts with no organization, so the person who deleted it becomes theirs. Deleting a contact leaves their deals with no main contact and the notes, calls and emails on those deals with no contact, so the person who deleted it becomes the last changer of each. A deal's change of place within its pipeline column, on its own, isn't a change. A record that hasn't been changed since it was added has no last changer.
- **Record pages** (organization, contact and deal) show it under the title, as small chips, each with the person's initials in a circle: "Added by Nina Hart · 3 Dec 2026", and, once it has been changed, "Last changed by Sam Okoro · 9 Dec 2026".
- **Timelines** show who added each activity at the end of its line of details, after its date and time, with their initials in a small circle, and **recent activity** on the dashboard shows it the same way, after when it happened.
- Records nobody added, such as the sample data, show "Sample data" in place of "Added by …", with no initials. A sample record that someone has changed also shows "Last changed by …".

## Local mode's made-up teammates

In local mode ([decision 17](platform.md#decision-17-local-mode-and-supabase-mode)), Accountable never contacts Supabase and the backend signs people in itself. Three made-up teammates can sign in, all with the password `sample-password`:

| Shown name | Email | Display name |
|---|---|---|
| Nina Hart | `nina@example.com` | Nina Hart |
| Sam Okoro | `sam@example.com` | Sam Okoro |
| casey | `casey@example.com` | None, so the part of the email before the @ is shown |

- They're fixed in code, so `npm run seed` and `npm run clear` don't change them, and they're the same on every computer. They aren't anyone's real account, so the end-to-end tests, the `ui-check` subagent and anyone trying Accountable sign in with them.
- In local mode only, the sign-in screen lists them under the panel, with their emails and the password, so anyone can sign in.
- The sign-in screen, its checks and its messages are the same as in Supabase mode, apart from that list. "Too many tries" and "Couldn't sign in" don't happen locally.
- A local session lasts until you sign out, through restarts of the backend, which `npm run dev` restarts each time its code changes.

## API

| Method and path | Purpose |
|---|---|
| `POST /api/auth/sign-in` | Local mode only. Body `{email, password}`. Replies with a token, or 401 with "Wrong email or password". In Supabase mode it doesn't exist (404): the browser signs in with Supabase |
| `GET /api/me` | The signed-in person (id, shown name, initials and email) and the team's time zone, or none without the setting ([decision 18](platform.md#decision-18-one-time-zone-for-the-team)) |

Every other route needs the token, as `Authorization: Bearer <token>`. With no token, or one that's expired, badly signed or from another Supabase project, the reply is 401 with `{"errors": {"sign_in": "Sign in to continue"}}`.

In Supabase mode the backend keeps Supabase's list of signing keys for an hour (decision 19). A token signed with a key that isn't on the kept list, as after Supabase rotates its keys, fetches the list again, at most once every 10 seconds, so made-up tokens can't make every request wait on Supabase. When the list can't be fetched or used (Supabase can't be reached, or answers with something that isn't a list of keys), or a token names a key that isn't on a list fetched less than 10 seconds ago, the reply is 503, never 401: the token may be fine, so nobody is signed out. A key still missing from a freshly fetched list is a 401.

The replies for one organization, contact or deal, and the activities in timelines and recent activity, include who added the record and who last changed it, each as the person's shown name, or none.

## Database table

- `people`: id (the person's id from Supabase, or the made-up teammate's in local mode), email, display_name (nullable, any length, since it comes from Supabase), created_at, updated_at. A row is saved, or brought up to date, from the token each time the person uses Accountable (decision 20).
- `organizations`, `contacts`, `deals` and `activities` each have created_by and updated_by, linked to `people` and nullable. Empty means nobody, as with the sample data, or that the record hasn't been changed since it was added.
