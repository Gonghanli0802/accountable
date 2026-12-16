# Plan: sign-in, search and a user menu

How `intent.md` gets built. The spec already describes the result: `docs/spec.md`, then mostly `docs/specs/sign-in.md`, `search.md` and `platform.md`, with the look under "Chosen mockup" (mockup 2, Header row) in `docs/specs/design.md`. Where this plan and the spec disagree, the spec wins and the plan gets fixed.

## Files that change

The files are grouped into six parts. Every file is in exactly one part, so each part can go to its own agent, working in its own worktree off `multi-user`, and no two agents ever edit the same file. Some parts have work in more than one phase. Files marked "(phase 2)" or "(phase 3)" change in that phase, and everything else in phase 1. When a part needs something from another part, the need is listed under "Between the parts" at the end of this section, and that list is the contract between them.

### Part A: Dependencies

The lead does this part first, so no other part edits a dependency file. Each new dependency, and the case for it:

- `pyproject.toml` and `uv.lock`:
  - `psycopg[binary]`: the Postgres driver behind SQLAlchemy's `postgresql+psycopg://`. psycopg 3 is the maintained driver, and its binary wheel needs no compiler or libpq, on Render or on a laptop.
  - `PyJWT[crypto]`: checks Supabase's tokens against its published signing keys (ES256 or RS256) and keeps the keys with its `PyJWKClient` cache. It also signs local mode's tokens. Checking signatures is exactly what the tech stack says not to hand-roll. `cryptography` comes with it.
  - `tzdata`: the time zone data for Python's `zoneinfo`. Windows doesn't have it, and without it the time zone tests fail there. It's pure data, published by the Python core team.
- `frontend/package.json` and `package-lock.json`:
  - `@supabase/supabase-js`: Supabase's own client. It signs in with an email and password, keeps the session in local storage, renews the token before it runs out, and keeps the browser's tabs in step. Doing that by hand means writing token renewal ourselves.
  - `@radix-ui/react-popover`: the search results and the menu are floating panels that must stay inside the window, close on Escape or a click outside, and put the focus back. The spec already uses Radix primitives for dialogs, menus, tooltips and selects (`platform.md`, Libraries).
  - Not added: a combobox library (the search box's keys are a few handlers on top of the popover) and a radio group library (native radio buttons already move and pick with the arrow keys, which is what the theme choices need).
- `frontend/vite.config.ts`: the two new packages go in `optimizeDeps.include`, so a page's first visit never re-optimizes.

### Part B: Backend platform: modes, settings, database, time zone and serving

- `backend/accountable/config.py` (changed): local settings (the SQLite path, as now, and `local_key_path()`, a file beside it) and `SupabaseSettings.from_environment()`, which reads `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, stops with a message naming each one that's missing, and turns `postgresql://` into `postgresql+psycopg://`. It also stops unless the key is a publishable one (`sb_publishable_...`), since the key goes into every page and a secret key there would get past row level security (from the independent review). Nothing in local mode calls it.
- `backend/accountable/clock.py` (changed): reads `ACCOUNTABLE_TIME_ZONE`. `today()` and `now()` give the team's date and clock time, as now without a zone, or the computer's when the setting isn't there. `time_zone_name()` is for `GET /api/me`, and `to_team_time()` turns an incoming time with an offset into the team's clock time. The arithmetic sits in a pure function that takes the instant and the zone, so tests can check 23:30 in Toronto without patching anything.
- `backend/accountable/db.py` (changed): the Postgres engine, with `pool_pre_ping` (Supabase's pooler drops idle connections) and a small pool (the free plan allows few connections, shared by Render and `npm start`). On Postgres, each transaction first takes a transaction-scoped advisory lock (`func.pg_advisory_xact_lock`), so changes that read before they write can't interleave even across two processes. The SQLite lock only covers one. There's no new SQL string. From the independent review, `schema_transaction(url)`: one transaction, under that same lock, on an engine of its own without the foreign keys listener (see `env.py`), and on SQLite with `autocommit=False`, so Python's sqlite3 keeps CREATE and ALTER inside the transaction rather than committing each one at once.
- `backend/accountable/app.py` (new): `create_app(mode)`, the app for either mode. It sets up the Host check (Supabase mode adds `RENDER_EXTERNAL_HOSTNAME`), the error handlers, a lifespan that prepares the database, the CRM router, and the sign-in routes (through Part C's `install_sign_in`). In Supabase mode it also serves the built frontend. Preparing the database (from the independent review) looks at the tables, runs the migrations and loads the sample data into a new database in one `schema_transaction`, so two servers starting at once on a new database load it once, and a start that stops part way leaves the database new. "New" is the same in both modes: none of Accountable's tables.
- `backend/accountable/main.py` (changed): `app = create_app(<local mode>)`. It's still what `npm run dev`, the tests and the end-to-end tests start. It never reads `.env` or the Supabase settings.
- `backend/accountable/web.py` (new): `app = create_app(<Supabase mode from the environment>)`, which is what `npm start` and Render start. The mode comes from which module is started, never from a setting. Before building the app it asks Supabase whether sign-ups are off, and stops unless they are (Part C's `auth/sign_ups.py`).
- `backend/accountable/frontend.py` (new): serves `frontend/dist` in Supabase mode. `/assets` is served as static files, and any other address outside `/api` gets `index.html`, with `<script type="application/json" id="accountable-config">` added before `</head>`. That script holds the Supabase URL and publishable key, with `<` escaped. An unknown `/api/...` path stays a JSON 404.
- `backend/accountable/cli.py` (changed): `seed` and `clear` always use the local file, whatever is in the environment, and they also empty `people` (each person is saved again from their token on their next request). `fill_with_sample(conn)` loads the sample data in the caller's transaction, so `seed` and the first start share it.
- `backend/accountable/upgrade.py` (changed): `has_accountable_tables(conn)`, the test for a new database in both modes (local mode's "the file doesn't exist yet" went with the independent review: a start interrupted after creating the file would never load the sample data). `upgrade(url)` runs in a `schema_transaction` of its own, and `upgrade_in(conn)` inside the caller's.
- `package.json` (root, changed): `start` builds the frontend, then runs `uv run --env-file .env uvicorn accountable.web:app --port 8000 --no-access-log`. Uvicorn's access log writes each address with its query, and a search's text names contacts and deals (from the independent review).
- `render.yaml` (new): one web service on the free plan. The build runs `npm ci`, builds the frontend and runs `uv sync --locked`, and the start runs uvicorn on `accountable.web:app` at `0.0.0.0:$PORT`, with `--no-access-log` as in `npm start`. The health check is `/`. It sets `ACCOUNTABLE_TIME_ZONE: America/Toronto` and the Node version, and it lists the three Supabase settings with `sync: false`, so they're entered in Render's dashboard and never written in the file.
- `.env.example` (new): the three setting names with no values, and where each one comes from in Supabase's dashboard. `.gitignore` already allows this file.
- Tests: `backend/tests/test_cli.py` (changed), `test_modes.py` (new), `test_clock.py` (new) and `test_frontend.py` (new). See Proof.

### Part C: Backend sign-in, people, who added what, and search

Sign-in and people are shared code, in a new `accountable/auth/` package. Search is in `crm`.

- `backend/accountable/auth/__init__.py` (new): `install_sign_in(app, tokens)` keeps the tokens on `app.state`, adds `GET /api/me`, and in local mode adds `POST /api/auth/sign-in`.
- `backend/accountable/auth/people.py` (new): the `people` table and `Person` (id, email, display name, shown name, initials). `save_person(conn, person)` reads the row first and writes only when something changed. Its write uses each dialect's `insert … on conflict do update` construct, so two first requests at once can't clash. Also `delete_all(conn)` for `seed` and `clear`.
- `backend/accountable/auth/tokens.py` (new): two classes with the same `person_from(token)` method, which raises `NotSignedIn`:
  - `LocalTokens(key_path)` signs and checks local tokens (HS256). They have no expiry, so a session lasts until you sign out, through restarts. The key is 32 random bytes, made once, in `local-session.key` beside the local database. Tests and the end-to-end tests get their own, and git already ignores `*.key`.
  - `SupabaseTokens(supabase_url, key_list=…, clock=…)` checks the signature against the keys at `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` (kept for an hour), the expiry, the issuer `<SUPABASE_URL>/auth/v1` and the audience `authenticated`. From the independent review, it finds the key itself rather than through PyJWT's `get_signing_key`, whose 30-second cooldown refused a key Supabase had just rotated in: a key id that isn't on the kept list fetches the list again, at most once every 10 seconds; still missing from a fresh list is a 401, and missing while a fetch isn't allowed yet is a 503 (it can't tell yet). A list that can't be fetched or used (not JSON, not an object, no usable key) is a 503 too. `key_list` and `clock` can be swapped, so tests use keys they make themselves and never wait.
  - Both read the person from `sub`, `email` and `user_metadata.display_name`. Local tokens are shaped the same way, with their own issuer.
- `backend/accountable/auth/sign_ups.py` (new, from the review): `require_sign_ups_off(settings)` reads Supabase Auth's public settings (`<SUPABASE_URL>/auth/v1/settings`, with the publishable key) and stops at start unless `disable_signup` is true, or when Supabase can't be asked. The backend accepts any token the project signs, so open sign-ups would let anyone in.
- `backend/accountable/auth/teammates.py` (new): the three made-up teammates, with fixed ids, and the password check (`sample-password`).
- `backend/accountable/auth/routes.py` (new): the `signed_in` dependency. It takes the `Authorization: Bearer` token, gets the person from the app's tokens, and saves them with `save_person`. Also the `SignedIn` type, `GET /api/me` and `POST /api/auth/sign-in`, each with its reply model.
- `backend/accountable/errors.py` (changed): `NotSignedIn` gives 401 `{"errors": {"sign_in": "Sign in to continue"}}`.
- `backend/accountable/migrations/env.py` (changed): migrations run on a connection without the foreign keys listener. On SQLite, batch mode copies a table and drops the old one, and with foreign keys on, SQLite refuses to drop a table that other rows point at. From the independent review, they run inside the caller's `schema_transaction` when given its connection, and in one of their own otherwise. The `PRAGMA` in `db.py` and migration 0003's row level security statements, which SQLAlchemy has no construct for, are the only SQL strings.
- `backend/accountable/migrations/versions/0002_people.py` (new): the `people` table, plus `created_by` and `updated_by` on the four record tables, each indexed. SQLite gets batch mode, and Postgres gets plain `ALTER TABLE`.
- `backend/accountable/migrations/versions/0004_full_display_names.py` (new, from the independent review): `people.display_name` becomes `Text`. It's saved from the token on every request, so a display name over 200 characters refused every request that person made on Postgres, `/api/me` included.
- `backend/accountable/migrations/versions/0003_row_level_security.py` (new, from the review): on Postgres only, row level security on every table, `alembic_version` included, with no policies, so Supabase's Data API reaches none of them. The backend owns the tables, so its queries are unaffected.
- `backend/accountable/crm/tables.py` (changed): `created_by` and `updated_by` (the person's id, nullable, linked to `people`, indexed) on all four tables. It imports `people`, so the link's target is on the metadata.
- `backend/accountable/crm/records.py` (changed): a helper that joins the two people onto a query, and one that turns them into `added_by` and `changed_by` shown names.
- `backend/accountable/crm/organizations.py`, `contacts.py`, `deals.py` and `activities.py` (changed): every function that writes takes `by`, the person's id, as a required keyword: `create`, `update`, `move`, `change_stage` and `make_customer`. It sets `created_by` on an insert, and `updated_by` everywhere `updated_at` changes, and nowhere else (a change of place in a column sets neither). A stage-change entry is added by whoever moved the deal. The queries for one record and for timelines (and so recent activity) include `added_by` and `changed_by`.
- `backend/accountable/crm/deletes.py` (changed): `delete(…, by=)`. The contacts that a deleted organization leaves with no organization, and the deals and activities that a deleted contact leaves without it, get `updated_by` with their `updated_at` (the activities from the independent review).
- `backend/accountable/crm/schemas.py` (changed): `added_by` and `changed_by` on `OrganizationDetail`, `ContactDetail`, `DealOut` and `ActivityOut`. `_local` uses `clock.to_team_time`. A website's 500 characters count the `https://` it gets (from the independent review), as in the form. `MAX_ID` becomes 2³¹ − 1, the largest id a Postgres `Integer` holds, so a bigger id is still a 404 rather than a database error. In phase 2, the `SearchResults` reply.
- `backend/accountable/crm/routes.py` (changed): the router needs a signed-in person, and each write passes `by=person.id`. In phase 2, `GET /api/search`.
- `backend/accountable/crm/search.py` (new, phase 2): `search(conn, q)`. It trims `q`, and an empty `q` or one over 200 characters finds nothing. It reads the names of the three kinds, with the fields for each result's line, and matches in Python with `str.lower()`, which works the same on both databases (SQLite's `lower()` only folds ASCII, and Postgres's depends on the database's locale) and treats `%` and `_` as ordinary characters. Names that start with the text come first, then the rest, each from A to Z. It returns five of each kind, with each kind's total.
- Tests: `backend/tests/conftest.py` (changed: the `client` sends a teammate's token, the builders pass `by`, a fixture gives a second teammate, and network connections are blocked, so any test that tried to reach Supabase would fail), `test_auth.py` (new), `test_people.py` (new), `test_who_added.py` (new), `test_search.py` (new, phase 2) and `test_migrations.py` (changed). Every existing CRM test file that calls a record function directly passes `by=` (`test_activities.py`, `test_api.py`, `test_bad_requests.py`, `test_dashboard.py`, `test_deletes.py`, `test_positions.py`, `test_stage_rules.py`, `test_validation.py`).

### Part D: Frontend sign-in, session, team clock, and who added what

- `frontend/src/auth/config.ts` (new): reads `#accountable-config`. With none, the page is in local mode.
- `frontend/src/auth/session.tsx` (new): `SessionProvider` and `useSession()`, which give the token, `signIn(email, password)` (turning failures into the spec's messages), `signOut()` and `sessionEnded()`. It has two back ends with the same shape:
  - Local: `POST /api/auth/sign-in`, with the token kept in local storage as `accountable-session`. Other tabs follow through the `storage` event.
  - Supabase: supabase-js, imported only in Supabase mode, so local mode never loads it. It renews the token before each request when the token is close to running out. When Supabase Auth can't be reached to renew it, it throws `SessionUnavailable` rather than giving no token, so the request fails as "Couldn't load" or "Couldn't save" and the session carries on (from the independent review).
  - From the independent review: `personOf(token)` reads the token's `sub` without checking it. `renew(refused)` and `sessionEnded(refused)` act only while the person that token was given to is the one signed in, and `onPersonChange(listener)` tells the gate before anything shows a change of person.
- `frontend/src/auth/me.ts` (new): `useMe()` fetches `GET /api/me` and gives the team's time zone to the clock.
- `frontend/src/auth/Gate.tsx` (new): signed out, it shows the sign-in screen in place of the app, at the same address, without sending any API request. Signed in, it waits for `/api/me`, then shows the app. When a session ends, the sign-in screen comes back at the same address, and after signing in again, the same page opens. Signing out leads to `/` and empties the query cache. From the independent review, any change of person, someone else signing in from another tab included, empties the cache before the page shows it, and the app is keyed by person, so open forms start again and the new profile loads before anything can be edited.
- `frontend/src/auth/SignIn.tsx` (new): the sign-in screen as `sign-in.md` and `design.md` describe it, with React Hook Form and Zod for the checks. It shows "Signing in…" while it waits and the messages on the form, keeps what was typed, and in local mode lists the teammates.
- `frontend/src/lib/people.ts` (new): `initials(name)`.
- `frontend/src/lib/clock.ts` (new): `setTeamTimeZone(zone)`, `now()` and `instantOf(clockTime)`. `now()` is the team's clock time, worked out with `Intl.DateTimeFormat`, or the computer's when there's no zone. From the independent review, it's text ("2026-12-03T14:30:00"), not a Date: a Date built from Toronto's fields in the browser's own zone moved by an hour where that zone changes to summer time that night. `instantOf` gives the real instant a clock time names, for "2 hours ago".
- `frontend/src/lib/dates.ts` (changed): `todayISO`, `formatLongDate`, `whenLabel` and `toDateTimeInput` default to `clock.now()` instead of `new Date()`. They, and `formatDateTime`, read clock times from their text (from the independent review). That covers the pipeline, deals, the deal form and the activity form without changing them.
- `frontend/src/lib/api.ts` (changed): sends `Authorization: Bearer <token>`. A 401 tells the session it has ended and gives an `ApiError` with status 401, never "Couldn't save". In Supabase mode, a 401 renews the token once and sends the request again. That's safe, because a 401 means the backend did nothing. From the independent review, it passes the token the request went with to `renew` and `sessionEnded`, so a late refusal never resends a request as someone who signed in since, or signs them out.
- `frontend/src/main.tsx` (changed): `SessionProvider` and `Gate` go around the router. Queries fetch again when a page opens and when its tab comes back into focus (decision 23). From the independent review, a page whose fetch fails again keeps what it showed, and any open form, with "Couldn't load" above it (`isRefetchError`), and only a first fetch that fails replaces the content; this covers the record pages, the three tables, the pipeline, the dashboard and timelines. The board's deals don't fetch again on focus while a pipeline move is pending (`useDeals` in `crm/queries.ts`). It imports the two new stylesheets. The theme call stays `applyTheme(storedTheme())`.
- `frontend/src/components/PageHeader.tsx` (changed): the header row's structure. The left side has the back link, title and subtitle, then a `meta` slot for the "Added by" chips. The right side holds, in order, a search slot, the page's actions and an account slot. The two slots come from a `HeaderTools` context, which stays empty until Part E fills it.
- `frontend/src/crm/pages/common.tsx` (changed): `RecordLoadError` (from the independent review) keeps the header row on a record page whose first fetch fails. `Loading` on record pages becomes a page with the header row, so the search box and initials are there while it loads.
- `frontend/src/crm/AddedBy.tsx` (new): the chips under a record page's title ("Added by **Nina Hart** · 3 Dec 2026", and "Last changed by …" only once it has been changed, or "Sample data" with no circle), and the short form that ends a timeline line.
- `frontend/src/crm/types.ts` (changed): `added_by` and `changed_by`.
- `frontend/src/crm/pages/Organization.tsx`, `Contact.tsx` and `Deal.tsx` (changed): the chips, through `meta`, and the loading page.
- `frontend/src/crm/Timeline.tsx` and `frontend/src/crm/dashboard/RecentActivity.tsx` (changed): who added each entry. "Now" comes from the team's clock.
- `frontend/src/crm/dashboard/Dashboard.tsx` (changed): the greeting and the date come from the team's clock.
- `frontend/src/styles/tokens.css` (changed): the three color rows `design.md` adds (initials circles, the chosen theme, the sign-in screen's left side), in both modes. All three go in now, so Part E needs no token of its own.
- `frontend/src/styles/sign-in.css` and `frontend/src/styles/people.css` (new): the sign-in screen, and the initials circles and chips. They're new files because Part E owns `global.css`.
- `frontend/src/test/render.tsx` (changed): renders inside a signed-in session with a given person, and with the header's slots.
- Tests: `auth/config.test.ts`, `auth/session.test.tsx`, `auth/Gate.test.tsx`, `auth/SignIn.test.tsx`, `lib/people.test.ts` and `lib/clock.test.ts` (new). Also `crm/AddedBy.test.tsx` (new), and `lib/dates.test.ts`, `lib/api.test.ts`, `main.test.tsx`, `components/PageHeader.test.tsx`, `styles/tokens.test.ts`, `crm/Timeline.test.tsx`, `crm/dashboard/RecentActivity.test.tsx`, `crm/dashboard/Dashboard.test.tsx` and `crm/pages/{Organization,Contact,Deal}.test.tsx` (changed).

### Part E: Frontend header row: the search box, the menu and the theme

- `frontend/src/components/Shell.tsx` (changed, phases 2 and 3): takes `search` the way it takes rail items, and fills `HeaderTools`. Phase 2 adds the search, and phase 3 adds the initials button and menu.
- `frontend/src/App.tsx` (changed, phase 2): passes the CRM's search box to the shell.
- `frontend/src/crm/search/HeaderSearch.tsx` (new, phase 2): the combobox in a Radix popover anchored to the box. It searches after a short pause. It shows the groups in order with their counts, the kind's icon, the matched part in bold, and each result's line. It handles the arrow keys, Enter and Escape, closes when the focus leaves, opens the chosen result's page and empties the box. From the independent review, the last search's results, still on show while typing pauses or the next search is on its way, can't be chosen, opened with Enter or announced. Screen readers get the combobox and listbox roles and a polite live region with the number of results.
- `frontend/src/crm/search/useSearch.ts` (new, phase 2): the query, `GET /api/search?q=`, fetched again for every search, so it finds what teammates just added.
- `frontend/src/crm/search/matched.ts` (new, phase 2): splits a name around the matched text, ignoring case.
- `frontend/src/auth/UserMenu.tsx` (new, phase 3): the initials button (with its tooltip and the label "Menu for Nina Hart") and the menu in a Radix popover, lined up with the button's right edge. The menu shows your initials, name and email, then the theme choices, then "Sign out". Escape or a click outside closes it and puts the focus back on the button.
- `frontend/src/components/ThemeChoice.tsx` (new, phase 3): Light, Dark and System as native radio buttons in a group named "Theme", styled as three choices side by side. Picking one switches at once, and the menu stays open.
- `frontend/src/lib/theme.ts` (changed, phase 3): `system` joins `light` and `dark`. `applyTheme` works out what System means from `prefers-color-scheme`, follows the device's changes while System is chosen, and stops when another theme is picked. `main.tsx`'s call stays the same.
- `frontend/index.html` (changed, phase 3): the inline script also understands `system`, so the page never flashes the wrong mode.
- `frontend/src/components/Rail.tsx` (changed, phase 3): the theme toggle is gone.
- `frontend/src/components/ThemeToggle.tsx` and `ThemeToggle.test.tsx` (deleted, phase 3).
- `frontend/src/styles/global.css` (changed, phases 2 and 3): the header row layout, the search box (300px, or 220px under 1280px) and its results, the initials button, and the menu. `.theme-toggle` is removed.
- Tests: `crm/search/HeaderSearch.test.tsx` and `crm/search/matched.test.ts` (new, phase 2), `auth/UserMenu.test.tsx` and `components/ThemeChoice.test.tsx` (new, phase 3), `components/Shell.test.tsx` and `App.test.tsx` (changed, phase 2), and `lib/theme.test.ts` and `components/Rail.test.tsx` (changed, phase 3).

### Part F: End-to-end tests, tooling and docs

- `playwright.config.ts` (changed): a setup project signs in as Nina Hart through the form and saves the browser's storage in the system's temp folder, outside the repo: it holds her token, and gitleaks flagged it in `e2e/.data/` (see STATUS, phase 1). Every other test starts from that storage, apart from the signed-out ones. The readiness check accepts the 401 the API now gives without a token.
- `e2e/sign-in.setup.ts` (new): the sign-in through the form.
- `e2e/fixtures.ts` (changed): `api` signs in through `POST /api/auth/sign-in`, as any teammate, and sends the token. It adds a `signedOut` helper. `startIn` can start in System. The page fails a test on any request that leaves `localhost`.
- `e2e/sign-in.spec.ts` (new).
- `e2e/record-pages.spec.ts` and `e2e/dashboard.spec.ts` (changed): who added what.
- `e2e/start.spec.ts` and `e2e/empty.spec.ts` (changed, every phase): the every-screen checks take in the sign-in screen (phase 1), the search box (phase 2) and the initials (phase 3).
- `e2e/search.spec.ts` (new, phase 2).
- `e2e/theme.spec.ts` (changed, phase 3): the theme through the menu, and System.
- `e2e/menu.spec.ts` (new, phase 3).
- `.claude/agents/ui-check.md` (changed, phases 1 and 3): signs in as Nina Hart with `sample-password` (the one form it may submit) and adds the sign-in screen to its pages. From phase 3 it switches themes through the menu and also shows the search results and the open menu.
- `AGENTS.md` (changed): one line saying that `npm start` works on the team's real data on Supabase, so an agent never runs it unless the person asks.
- `docs/TECH_STACK.md` (changed): Supabase and Render are here now, along with `npm start`.
- `docs/specs/platform.md` (changed): fills in the three "Chosen in the plan" rows under Libraries (psycopg, PyJWT, supabase-js) and adds tzdata and the Radix popover. Under Architecture, a line says the backend adds the Supabase settings to the page in Supabase mode, which is how the browser knows its mode.
- `docs/STATUS.md` (changed, every phase): how to run it (`.env`, `npm start`, adding people and setting their display names in Supabase's dashboard, Render), and an entry for each phase with the person's verdict.

### Between the parts

| From → to | What |
|---|---|
| C → B | `install_sign_in(app, tokens)`, `LocalTokens(key_path)`, `SupabaseTokens(supabase_url)`, `fill_with_sample(conn)` and `people.delete_all(conn)` |
| B → C | `clock.today()`, `clock.now()`, `clock.time_zone_name()`, `clock.to_team_time(dt)` and `config.local_key_path()` |
| C → D | `POST /api/auth/sign-in` takes `{email, password}` and gives `{token}`, or 401 with `{"errors": {"email": "Wrong email or password"}}`. `GET /api/me` gives `{id, name, initials, email, time_zone}`, where `time_zone` is null without the setting. One record, timelines and recent activity have `added_by` and `changed_by`, a shown name or null. Any route given no valid token answers 401 with `{"errors": {"sign_in": "Sign in to continue"}}` |
| B → D | In Supabase mode only: `<script type="application/json" id="accountable-config">{"supabaseUrl": …, "supabasePublishableKey": …}</script>` |
| C → E | `GET /api/search?q=` gives `{organizations: {total, results: [{id, name, industry}]}, contacts: {total, results: [{id, name, organization_name}]}, deals: {total, results: [{id, name, organization_name, stage}]}}` |
| D → E | The `HeaderTools` context (`search` and `account` slots) in `PageHeader.tsx`, `useSession().signOut()`, `useMe()`, `initials()`, the `.initials` class in `people.css`, the new tokens, and `renderWithProviders`' session option |
| D, E → F | The accessible names in the spec: the "Email" and "Password" fields, the "Sign in" button, the combobox "Search organizations, contacts and deals", the button "Menu for Nina Hart", the radio group "Theme" and the "Sign out" item |

## Order of work

Each phase ends with `npm run check` passing, screenshots shown to the person, their verdict in `docs/STATUS.md`, and a commit. Parts that run at the same time work in their own worktrees, and the lead merges them in the order given, running `npm run check:quick` after each merge.

### Phase 1: sign-in and the database

1. **Part A** (the lead): the dependencies. `npm run check:quick` still passes, with no code changed.
2. **Parts B, C and D, at the same time.**
   - B: the clock and settings first, then `create_app` in local mode, keeping every current test passing, then Supabase mode, serving the built app, `render.yaml` and `npm start`.
   - C: tokens and people, then the routes and `install_sign_in`, then the migration, then who added what through the CRM.
   - D: built against the shapes under "Between the parts", with the fake backend in `frontend/src/test/api.ts`.
3. The lead merges B, then C (they meet at `install_sign_in`), then D.
4. **Part F:** the end-to-end tests sign in (the setup project and the fixtures), plus `sign-in.spec.ts`, who added what, and the sign-in screen in the every-screen checks. ui-check signs in. Also `AGENTS.md`, `TECH_STACK.md` and the Libraries rows in `platform.md`. `npm run check` passes, and it passes again with the three Supabase settings set to addresses that don't exist.
5. **With the person, against Supabase:** they add two people in Supabase's dashboard, one with a display name and one without, fill in `.env`, and run `npm start`. The first start creates the tables and loads the sample data. They sign in, add and change a record, and see their name on it, and they see a wrong password refused. Their token's claims show where the display name is (Risks).
6. Screenshots of the sign-in screen and a deal page with its chips, in light and dark mode, beside mockup 2's go to the person. Their verdict goes in `docs/STATUS.md`.

### Phase 2: search

1. **Parts C and E, at the same time.** C builds `search.py`, the route and its reply. E builds the search slot in the shell and `HeaderSearch`, against the agreed shape with the fake backend.
2. **Part F:** `search.spec.ts`, and the search box in the every-screen checks. `npm run check` passes.
3. Screenshots of the dashboard's header row and of the results after typing "car", in both modes, beside mockup 2's, for the person's verdict.

### Phase 3: the menu under your initials

1. **Part E:** `UserMenu` and `ThemeChoice` in the account slot, System in `theme.ts` and `index.html`, and the toggle off the rail.
2. **Part F:** `theme.spec.ts` through the menu, `menu.spec.ts`, the initials in the every-screen checks, and ui-check through the menu. `npm run check` passes.
3. ui-check runs, and its report and screenshots go to the person with mockup 2's: every screen in both modes, the menu open in dark mode, and the sign-in screen.
4. **With the person, against Supabase:** sign in with a real account, see your name and initials, add and change a record and see your name on it, search with capitals, move a card on the pipeline, and sign out. Their verdict goes in `docs/STATUS.md`.

After phase 3, the change moves on to Review (`docs/REVIEW.md`), then Deploy. Deploy covers the first Render deploy, with the person entering the three settings in Render's dashboard, and then `docs/IMPROVE.md`.

## Risks

1. **The Supabase project might sign tokens with the old shared secret (HS256).** Its key list would be empty, and every token would be refused. Checked on 10 Dec 2026: the project lists one EC key (ES256), so the backend can check tokens with the public key alone. If the project ever goes back to the shared secret, it would need moving to asymmetric keys again in Supabase's dashboard (JWT Keys). The backend doesn't take the shared secret: that would be a fourth secret setting, which the intent doesn't have.
2. **Where the display name is in the token.** The dashboard's display name is expected in `user_metadata.display_name`, but that hasn't been seen in a real token yet. Mitigation: step 5 reads one real token's claims. If the name is elsewhere, only `SupabaseTokens` changes. The tests use the agreed claim.
3. **Postgres never runs in the tests** (the intent keeps them on SQLite). Known differences, each handled:
   - A Postgres `Integer` holds only 32 bits: `MAX_ID` becomes 2³¹ − 1, so a bigger id is still a 404.
   - Text lengths are enforced on Postgres: every form limit already fits its column (checked: 200, 500, 100, 320, 50, and `Text`). The independent review found two that didn't: a website's 500 didn't count the `https://` added to it, and `people.display_name` (200) took whatever Supabase had. The website's limit now counts it, in the form and the API, and migration 0004 makes the display name `Text`.
   - `lower()` differs between the two databases: search matches in Python.
   - Read-then-write isolation: the advisory lock.
   - Supabase's pooler drops connections and allows few of them: `pool_pre_ping` and a small pool.
   - Migrations: a test renders them as Postgres SQL, and the first `npm start` runs them for real.

   Mitigation for whatever is left: the person's pass with `npm start` goes through every kind of write once.
4. **SQLite batch migrations with foreign keys on.** Copying a table that others point at fails only when there are rows in it, so an empty test database would hide the problem. Mitigation: migrations get their own engine, without the listener, and a test upgrades a database with rows in every table from 0001 to the latest migration.
5. **The local signing key and gitleaks.** `gitleaks dir .` also scans files git ignores. The key is raw bytes, not text, so it shouldn't match a rule. If gitleaks flags it anyway, we ask the user before adding anything to `.gitleaks.toml` (AGENTS.md: never weaken a rule without asking).
6. **Render's Python runtime and Node.** Render supports uv when `uv.lock` is at the repo root. Whether Node 24 is there to build the frontend isn't confirmed. Mitigation: the first deploy's build prints `node --version`. If Node is missing, a Dockerfile with both still makes one web service.
7. **`npm start` changes the team's real data,** and its first start loads the sample data into Supabase, once. Mitigation: the line in `AGENTS.md`: only the person runs it, or an agent runs it when the person asks.
8. **Tokens running out.** A request sent just as a Supabase token expires would show the sign-in screen while the session is still alive. Mitigation: the token is renewed before a request when it's close to running out, and a 401 renews it once and sends the request again. That's safe, because the backend did nothing. The independent review added two cases: the renewal and the sign-out act only for the person the refused token was given to (another tab may have signed someone else in), and Supabase Auth that can't be reached is a connection problem, not a signed-out session.
9. **Tabs in step.** Supabase mode relies on supabase-js keeping tabs in step, and local mode on the `storage` event. Mitigation: an end-to-end test with two pages, in local mode. Supabase mode is checked by the person.
10. **Pages fetching again on focus (decision 23) during a drag.** A fetch on focus could overwrite a move that's still on its way. Mitigation: the move already cancels the board's fetches while it's pending. The existing drag tests, including the one that once failed mid-drag (STATUS, 2026-12-05), must keep passing. The independent review found that cancelling isn't enough: a focus during the move started a new fetch, which put the card back. `useDeals` now skips fetching on focus and on reconnect while a move is pending, and the last move to settle fetches again.
11. **"Now" from the wrong clock.** Someone outside Toronto would see the wrong day if any code still used `new Date()` as "now". Mitigation: every "now" goes through `lib/clock.ts`. Part D replaces the ones that exist today (the defaults in `dates.ts`, and the `new Date()` in `Dashboard.tsx` and `RecentActivity.tsx`), and the review checks for new ones. The independent review found that a "now" kept as a Date in the browser's zone was still wrong by an hour where that zone changes to summer time that night, so clock times are text, and only `instantOf` turns one into a real instant.
12. **A write on every request.** Saving the person from each token could mean one more write per request. Mitigation: it reads first and writes only when the email or display name has changed.
13. **Search reads every name.** That's fine for a small team (thousands of records). If it gets slow, matching can move into SQL with a stored lower-case name.
14. **Parts drifting apart.** Mitigation: "Between the parts" is the contract. D and E test against it with the fake backend, F tests the real thing, and every merge runs `npm run check:quick`.
15. **The header split across two parts.** D owns `PageHeader` and the chips' styles, and E owns the header row's styles in `global.css`, so they could clash. Mitigation: screenshots beside mockup 2 after phases 2 and 3, judged by the person.
16. **Unit tests under a second.** Mitigation: the Supabase tests make their EC keys once per module, the key list is a fake with no network, and the search box's pause runs on fake timers, never a real wait.
17. **Console noise from 401s.** The end-to-end fixture fails a test on any 4xx answer from `/api`. Mitigation: signed out, the page sends no API request at all, and the one test of an ended session allows its 401.

## Proof

### Backend unit tests (pytest)

- `test_auth.py` (C):
  - 401 with "Sign in to continue" for each of these: no token; a header that isn't `Bearer`; an expired token; a badly signed one; one from another project (wrong issuer); the wrong audience; a local token in Supabase mode; and a Supabase token in local mode.
  - A good Supabase token is accepted, using EC keys the test makes and a fake key list.
  - An unknown key id fetches the keys once more, as after Supabase rotates them.
  - From the independent review, against a stand-in key list on this computer, through the same key-list client the app uses and a clock the test sets: the list is fetched once and kept; a key rotated seconds after the last fetch is accepted after one more fetch; an unknown key soon after a fetch for one is a 503, and a 401 once a fresh list doesn't have it; two requests at once with a rotated key fetch the list once and both get in; a token that names no key is a 401 without asking Supabase; a list that isn't JSON, isn't an object, has no keys or no usable key is a 503; and a display name of any length is kept in full.
  - The person comes from the token, never from a body field, a query or another header.
  - Each teammate signs in with `sample-password`. A wrong password and an unknown email both get "Wrong email or password".
  - Supabase mode has no `POST /api/auth/sign-in` (404).
  - A local token still works with a new `LocalTokens` on the same key file, as after a restart.
  - `GET /api/me` gives the id, shown name, initials, email and time zone (null without the setting).
  - Every CRM route refuses a request with no token. The test is generated from the app's routes, so a new route can't slip through.
- `test_people.py` (C):
  - Shown names: the display name; the part of the email before the @ when the display name is missing or only spaces.
  - Initials: "Nina Hart" NH, "Mary Ann de la Cruz" MC, "jordan.lee" JL, "casey" C.
  - `save_person` adds a person, brings a changed display name up to date, writes nothing when nothing changed, and keeps the row of someone no longer in Supabase.
- `test_who_added.py` (C), through the API as two teammates:
  - Who added and who last changed each kind of record, on add and on edit. Nobody has last changed a record until it's changed.
  - A stage-change entry is added by whoever moved the deal.
  - Won makes the mover the contact's last changer.
  - Deleting an organization makes the deleter the last changer of the contacts it leaves. Deleting a contact does the same for the deals it leaves, and for the notes, calls and emails it was on (from the independent review).
  - A change of place in a column changes neither the changer nor the time.
  - Sample records have no `added_by`.
  - A changed display name shows on old records after that person's next request.
- `test_search.py` (C, phase 2):
  - Finds part of a name in any case. "JOSÉ" finds "José", and "jose" doesn't.
  - `%` and `_` are ordinary characters.
  - Names that start with the text come first, then the rest, each from A to Z.
  - Five of each kind, with the right totals. A kind with no matches is empty.
  - Each result's line fields, a missing organization included.
  - An empty `q`, spaces only, and over 200 characters find nothing.
  - The route needs a token.
- `test_migrations.py` (C):
  - Upgrading creates exactly the tables on the metadata, `people` included, with the eight new indexes.
  - Upgrading twice changes nothing.
  - A database at 0001 with rows in every table upgrades to the latest migration, keeping every row and link.
  - Every migration renders as Postgres SQL in Alembic's offline mode, with no database.
  - On Postgres, every table on the metadata, and `alembic_version`, has row level security.
  - Migration 0004 renders as `ALTER TABLE people ALTER COLUMN display_name TYPE TEXT` (SQLite doesn't enforce lengths, so only the Postgres SQL shows it).
- `test_sign_ups.py` (C, from the review), against a stand-in for Supabase Auth on this computer: it starts when sign-ups are off, sending the publishable key; it stops at start when they're on or the answer doesn't say, when Supabase refuses the key or doesn't answer with JSON, and when it can't be reached; and starting `accountable.web` stops when sign-ups are on.
- Existing CRM tests (C) pass unchanged, apart from `by=`. An id above 2³¹ − 1 is a 404 in an address and "Choose an organization" (and so on) in a request.
- `test_clock.py` (B):
  - 23:30 in Toronto is still today there when it's already the next day in UTC.
  - This month at the end of a month.
  - The change to and from daylight saving time.
  - The computer's clock without the setting.
  - A time sent with an offset becomes the team's clock time.
- `test_modes.py` (B):
  - Local mode ignores the three Supabase settings in the environment: it uses the SQLite file and local tokens, and keeps its sign-in route.
  - Supabase mode stops at start naming each missing setting, and stops for a key that isn't a publishable one (a secret key, a JWT-shaped key, a key with a space), without printing the key.
  - Neither Supabase launch, `npm start` or Render's, has an access log.
  - `postgresql://` becomes `postgresql+psycopg://`.
  - The Host check in each mode, `RENDER_EXTERNAL_HOSTNAME` included.
  - The sample data loads only into a database with none of Accountable's tables. It doesn't load on the next start, after the team deletes it, or after `clear`. The test uses a SQLite URL as the "Supabase" database, so no Postgres is needed.
  - From the independent review: two servers starting at once on a new database load the sample data once, with no repeated pipeline positions; a start that stops part way leaves the database new for the next one.
- `test_frontend.py` (B):
  - Supabase mode serves `index.html` with the config at `/` and `/deals/12`, with `</script>` in a value escaped, and serves the assets.
  - An unknown `/api/...` path is a JSON 404.
  - Local mode doesn't serve the page.
- `test_cli.py` (B): `seed` and `clear` change only the local file, with `DATABASE_URL` set to something else. `clear` also empties `people`. Starting the app no longer calls a CRM route. A database file with none of Accountable's tables gets the sample data (from the independent review).
- `test_validation.py`: a website's 500 characters count the `https://` it gets (from the independent review).

### Frontend unit tests (Vitest)

- Part D:
  - `config`: no config means local mode; a config gives the URL and key.
  - `session`, local mode: signing in keeps the token and signing out removes it; another tab's sign-in or sign-out is followed; supabase-js is never loaded.
  - `session`, Supabase mode (supabase-js mocked): it signs in with the email and password. Bad credentials give "Wrong email or password", too many tries give "Too many tries. Wait a few minutes and try again.", and no connection gives "Couldn't sign in. Check your internet connection and try again."
  - `SignIn`: "Enter your email" and "Enter your password", "Signing in…" with the button disabled, messages on the form, typed text kept, Enter signs in, the teammates line only in local mode, and the spec's wording.
  - `Gate`: signed out, the sign-in screen at the same address, with no API request; after signing in, that address's page; a 401 brings the sign-in screen back, then the same page; signing out leads to `/` and empties the cache; it waits for `/api/me` and sets the zone.
  - `people`: the four initials examples.
  - `clock`: the team's now at a fixed instant (23:30 in Toronto when it's the next day in UTC), daylight saving, and the computer's clock with no zone. From the independent review: the team's clock time with the browser in Berlin on the night its clocks change, and `instantOf` across Toronto's change.
  - `dates`: the defaults follow the team's clock, and "2 hours ago" is real time across a change to summer time.
  - `api`: the `Authorization` header; a 401 ends the session and isn't "Couldn't save"; Supabase mode renews the token and retries only once. From the independent review: the renewal and the end name the refused token; a refusal that arrives after someone else signed in isn't resent and doesn't sign them out; Supabase Auth that can't be reached is "Couldn't save", with no request sent.
  - `session`, from the independent review: a renewal another tab already did is taken from storage; Supabase Auth that can't be reached throws rather than signing out, and a start while it can't be reached shows the sign-in screen; a renewal or an end for someone no longer signed in does nothing; `personOf`.
  - `Gate`, from the independent review: someone else signing in from another tab clears an open form and loads their profile, and a renewal for the same person keeps it.
  - Record pages, from the independent review: a first fetch that fails keeps the header row; a fetch again that fails keeps the page, an open form and what's typed in it, with "Couldn't load" until a fetch works; a 404 on a fetch again is "Not found".
  - `queries`, from the independent review: a focus while a pipeline move is on its way doesn't fetch the board again.
  - `schemas`, from the independent review: the website's limit counts `https://`.
  - `main`: the gate around the router, and fetching again on focus.
  - `PageHeader`: the chips under the subtitle; the search, actions and account slots in that order.
  - `AddedBy`: the chips' text and dates; "Last changed by" only once the record is changed; "Sample data" with no circle; the short form for timelines.
  - Who added what on the three record pages, in timelines and in recent activity. Record pages show the header row while loading. The dashboard's greeting and date come from the team's clock.
  - `tokens`: the contrast of the three new color pairs in both modes, all AA.
- Part E, phase 2:
  - `HeaderSearch`: after the pause (fake timers), it shows the groups in order with their counts. It leaves out empty groups, shows at most five per group, puts the match in bold, and shows each line, "No organization" included. Spaces only show nothing.
  - "No matches for 'xyz'", and "Couldn't search".
  - The arrow keys, Enter (opens the page and empties the box) and Escape (keeps the text). The results close when the focus leaves. From the independent review, the last search's results can't be chosen, opened or announced until the new ones arrive.
  - The combobox role, and the number of results announced.
  - `matched`: the matched part, ignoring case.
  - `Shell` and `App`: the search box on every page, "Not found" included.
- Part E, phase 3:
  - `UserMenu`: the initials, the tooltip and the label. It opens with a click, Enter, Space or the down arrow. It shows the name and email, and cuts a long name short, with a tooltip. Escape and a click outside close it and put the focus back. "Sign out" signs out.
  - `ThemeChoice`: a radio group named "Theme"; left and right arrows move and pick; the current choice is highlighted; the menu stays open after a pick.
  - `theme`: System, Light and Dark are stored and read back. Nothing stored, or something unknown, means light. A browser that won't store the choice still switches. System follows the device and its changes, and stops following once Light is picked.
  - `Rail`: no theme toggle.

### End to end (Playwright, in Chrome, signed in as Nina Hart unless a test says otherwise)

- `sign-in.setup.ts`: signs in through the form.
- `sign-in.spec.ts` (phase 1):
  - Signed out, every section, a record page and "Not found" show the sign-in screen at their own address, and the API refuses a request with no token.
  - A wrong password, and empty fields.
  - A link to `/deals/<id>` opened while signed out leads to that deal after signing in.
  - The teammates line.
  - Signing in on one page signs in another page already open.
  - A session that ends shows the sign-in screen, and after signing in, the same page.
- `record-pages.spec.ts` and `dashboard.spec.ts` (phase 1):
  - "Added by Sam Okoro" on a record Sam added through the API, and "Last changed by Nina Hart" after Nina edits it in the browser.
  - "Sample data" on a sample record.
  - Who added each timeline entry, and each recent activity.
- `start.spec.ts` and `empty.spec.ts` (every phase): every screen, the sign-in screen included, with no console errors and no request leaving `localhost`, in light and dark mode, with the sample data and after clearing it. From phase 2, the search box is on every screen; from phase 3, the initials too.
- `search.spec.ts` (phase 2):
  - Finds an organization, a contact and a deal by part of a name typed in capitals.
  - The arrow keys and Enter open the chosen record's page and empty the box.
  - Escape keeps the text.
  - "No matches for 'xyz'".
  - It finds a record just added through the API.
- `theme.spec.ts` (phase 3):
  - The menu switches the mode, and the choice survives a reload and a new page.
  - System follows the device's setting (`emulateMedia`), and its change while the page is open.
  - No flash of the wrong mode.
  - No toggle on the rail.
  - The dark mode checks for dialogs, menus, toasts and charts, as now.
- `menu.spec.ts` (phase 3):
  - Opens with a click and with the keyboard. Escape puts the focus back.
  - "Sign out" shows the sign-in screen at `/`, and signing in again opens the dashboard.
  - Signing out on one page signs out another page that's open.
- Every existing spec passes, signed in.

### Commands and by hand

- `npm run check` passes at the end of each phase. It passes again with `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` set to addresses that don't exist, which shows that no check touches Supabase.
- The person runs `npm start` against Supabase (phases 1 and 3, as in Order of work). They also judge the screenshots beside mockup 2 after each phase, in light and dark mode, and their verdict goes in `docs/STATUS.md`. Neither the tests nor ui-check stand in for them.
