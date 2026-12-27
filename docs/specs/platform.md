# Spec: Platform

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Decisions

### Decision 8: One documented command on a fresh computer

Before `npm run dev` can work, the computer needs Node.js and uv, and `npm install` has to run once.

*Decided:* `docs/STATUS.md` lists the two programs to install, and then two commands: `npm install` (once, which also runs `uv sync` through a `postinstall` script) and `npm run dev` (every time). From then on, starting the app is the one command. `npm run dev` opens the dashboard in the browser by itself.

### Decision 17: Local mode and Supabase mode

Accountable runs in two places: on the computer of whoever works on it, with no internet, and on Render for the team, against Supabase. The Supabase settings sit in `.env` on that same computer. A slip mustn't let a laptop change or wipe the team's data, or let anyone on the internet sign in as a made-up teammate.

*Decided:* two modes, and the command decides which, never what's in `.env`:

- **Local mode:** `npm run dev`, `npm run seed`, `npm run clear` and every test, the end-to-end tests and the `ui-check` subagent included. The SQLite file, the made-up teammates (see ["Local mode's made-up teammates"](sign-in.md#local-modes-made-up-teammates)), and no internet. These commands never read `.env`, and ignore the Supabase settings even when they're set in the environment.
- **Supabase mode:** `npm start`, which takes the settings from `.env`, and Render, which has them in its dashboard. Postgres and Auth on Supabase, with real people signing in. It needs all three Supabase settings, and if any is missing it stops at start with a message naming it, rather than falling back to local mode. It also stops at start while the Supabase project lets anyone sign up (see ["People"](sign-in.md#people)).

Local mode answers only to `localhost` and `127.0.0.1`, so even if it were started on Render by mistake, nobody could reach it from the internet.

### Decision 18: One time zone for the team

Render's clock runs in UTC, and the team works in Toronto. If each part of Accountable used its own clock, a deal could be late on the dashboard but not on its card, the dashboard's "this month" could start five hours early, and a stage change logged by the server at 14:00 would show as 19:00.

*Decided:* one time zone for the whole team, `ACCOUNTABLE_TIME_ZONE` in `render.yaml`, set to `America/Toronto`. The backend works out today and now in that zone, and gives the zone to the frontend with the signed-in person (`GET /api/me`), which uses it too. It decides late deals, overdue follow-ups, the follow-ups due today and coming up, this month's revenue and the six months of the charts, the close date a deal gets when it's won or lost, the date and time an activity form starts with, "2 hours ago", and the dashboard's greeting and date. Dates with times are stored and shown as the time on the team's clock, so a call logged at 14:30 shows as 14:30 to everyone, wherever they are. The browser reads and writes them as they're written, never through its own time zone, whose change to or from summer time could move them by an hour, and "2 hours ago" is real time, worked out in the team's zone. Without the setting, as with `npm run dev`, `npm start` and the tests, Accountable uses the computer's own clock, as before.

## Architecture

```
Local mode:     Browser ── React app (Vite, port 5173) ──/api──► FastAPI (port 8000) ──► SQLite file

Supabase mode:  Browser ──► FastAPI on Render: the built React app and /api ──► Postgres on Supabase
                   └──────── sign-in ────────► Supabase Auth
```

- **Frontend** in `frontend/`: React, TypeScript and Vite. In local mode, Vite's dev server passes `/api` requests to the backend, so the browser talks to one address. In Supabase mode the frontend is built, and FastAPI serves it.
- **Backend** in `backend/`: FastAPI, with the data access in SQLAlchemy Core (table definitions and query builders, no raw SQL, apart from two statements it has no construct for: SQLite's foreign keys pragma, and Postgres's row level security in migration 0003), and Pydantic models for the requests and replies. The same code runs on SQLite and on Postgres. Business rules (stage changes, deletes, the dashboard figures, search) live in plain Python functions that the routes call, so pytest can test them without HTTP.
- **Database:** in local mode, one SQLite file at `backend/data/accountable.db`, which git ignores. The path can be changed with the `ACCOUNTABLE_DB_PATH` environment variable, which the tests use to get a database of their own. In Supabase mode, Postgres on Supabase, through `DATABASE_URL`. Foreign keys are turned on in both. Changes that read before they write can't interleave, on either database, so two moves at once can't undo each other.
- **Sign-in:** in local mode the backend signs the made-up teammates in itself. In Supabase mode the browser signs in with Supabase Auth and the backend checks Supabase's token on every request (see ["Sign-in and people"](sign-in.md)).
- **How the browser knows its mode:** in Supabase mode, the backend adds Supabase's address and publishable key to the page it serves, as a `<script type="application/json" id="accountable-config">`. A page without it, as Vite serves it in local mode, signs in locally.
- **Code areas:** the CRM lives in its own `crm` folder in both the backend and the frontend, beside shared code, ready for later areas of the Business OS. Sign-in and people are shared code, since every later area needs them. Search lives in `crm`, since it finds CRM records.
- **Host check:** the API refuses Host headers other than `localhost` and `127.0.0.1`, so a web page can't reach it through DNS rebinding. In Supabase mode it also answers to its own Render address, which Render provides as `RENDER_EXTERNAL_HOSTNAME`. So a real phone or tablet can open Accountable at its Render address, and never on someone's computer.

## Settings

| Setting | Where it's set | What it's for |
|---|---|---|
| `DATABASE_URL` | `.env`, for `npm start`; Render's dashboard | Supabase's Postgres. It's the session pooler's connection string from the Connect panel in Supabase's dashboard, which works over IPv4: Supabase's direct address needs IPv6, which Render doesn't have |
| `SUPABASE_URL` | `.env`, for `npm start`; Render's dashboard | The Supabase project's address |
| `SUPABASE_PUBLISHABLE_KEY` | `.env`, for `npm start`; Render's dashboard | Supabase's publishable key (`sb_publishable_...`), the only key the browser holds. It goes into every page, signed in or not, so Supabase mode stops at start with a message for any other key: a secret key there would get past row level security |
| `ACCOUNTABLE_TIME_ZONE` | `render.yaml` | The team's time zone, `America/Toronto` (decision 18) |
| `ACCOUNTABLE_DB_PATH` | The tests | Where the local SQLite file is, so each test run has its own |

The three Supabase settings never go in `render.yaml` or anywhere else in the repo. `.env` is ignored by git.

## Libraries

Popular, well-supported libraries, as the tech stack asks:

| Need | Library |
|---|---|
| Pages and addresses | React Router |
| Fetching data and keeping it fresh, with instant updates on drag | TanStack Query |
| Tables (sorting, searching) | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Forms and checks | React Hook Form with Zod |
| Dialogs, menus, tooltips, selects | Radix UI primitives (the menu and the search results in Radix Popover) |
| Short messages | Sonner |
| Icons | Lucide |
| Dates | date-fns |
| Fonts | Fontsource |
| Running backend and frontend together | concurrently |
| Backend server | Uvicorn |
| Postgres from SQLAlchemy | psycopg 3 (`psycopg[binary]`) |
| Checking Supabase's tokens in the backend | PyJWT (`pyjwt[crypto]`), with its key-set client for Supabase's public signing keys |
| Signing in with Supabase Auth in the browser | supabase-js (`@supabase/supabase-js`), loaded only in Supabase mode |
| The team's time zone on any computer | tzdata, so the backend knows every time zone even where the system has none |

## API

JSON, under `/api`. Dates are `YYYY-MM-DD`, and dates with times are ISO 8601, as the time on the team's clock (decision 18). Lists come back whole (the data is small), with linked names included so the tables need no extra requests.

Each area file lists its own routes, under API.

Every route needs a signed-in person's token, apart from local mode's sign-in route (see ["Sign-in and people"](sign-in.md#api)). Every reply has a Pydantic model. Replies use 401 when the request has no valid token, 404 for a record that doesn't exist (including an id too big to store), 422 for a failed check, always as `{"errors": {"field": "message"}}`, 409 when a request breaks a rule, such as deleting a stage change, and 503 when Supabase mode can't check a token because of Supabase rather than the token (see ["Sign-in and people"](sign-in.md#api)). A linked id in a request that can't exist gives 422 with "Choose an organization", "Choose a deal" and so on.

## Database

Each area file lists its own table's columns, under Database table. Every record table has created_by and updated_by, linked to the `people` table (see ["Sign-in and people"](sign-in.md#database-table)).

Indexes on every foreign key and on `(stage, position)`. The tables are created and changed through migrations (Alembic), which the backend runs when it starts, on SQLite and on Postgres alike, so a later change to a table keeps the data already in it. A start runs them, and loads the sample data into a new database, in one transaction under the lock every change takes (decision 9), on a connection with SQLite's foreign keys off, since SQLite's way of changing a table copies it and drops the old one.

On Postgres, every table, Alembic's own `alembic_version` included, has row level security turned on with no policies. Supabase's Data API, which anyone with the publishable key can call, then reaches none of them, so the only way to the data is through the backend, which checks the token. The backend owns the tables, so its own queries aren't held back. A migration that adds a table turns it on for that table too.

## Commands

As in `docs/TECH_STACK.md`, with `npm install` once beforehand (decision 8):

- `npm run dev` runs Accountable in local mode (decision 17): the backend and the frontend together, against the local file, with the made-up teammates. It needs no internet connection.
- `npm start` builds the frontend and runs Accountable the way Render does: one server on this computer serving the built app and the API, in Supabase mode, with the settings from `.env`, and without Uvicorn's access log (see "Running on Render"). It needs an internet connection, you sign in with your own Supabase account, and everything done there changes the team's real data.
- `npm test` runs every test, in local mode.
- `npm run seed` and `npm run clear` change only the local file, even with the Supabase settings in `.env` or the environment. They work whether or not the app is running, and the app shows the new data after a refresh. Nothing resets or empties the team's data on Supabase (decision 9).

## Running on Render

- Accountable is one web service on Render's free plan, described by `render.yaml` in the repo. Render builds the frontend and installs the backend, then starts FastAPI, which serves the built app and the API from one address, `https://<name>.onrender.com`. Any address that isn't an API route or a built file gets the app's page, so a refresh on `/deals/12` stays on it.
- Each time it starts, the migrations bring Supabase's database up to date. The first start against an empty database creates the tables and loads the sample data (decision 9).
- Uvicorn runs without its access log, there and with `npm start`: it writes each request's address with its query, and a search's text names contacts and deals. Errors are still logged.
- The three Supabase settings are entered in Render's dashboard. `render.yaml` names them without their values, and sets the time zone (see "Settings").
- On the free plan, Render puts the service to sleep after 15 minutes with no visits, and the first visit after that waits about a minute while it wakes up.
- It needs Supabase to be reachable. When it isn't, signing in says "Couldn't sign in" and pages say "Couldn't load".

## Testing

As in `docs/TECH_STACK.md`, `npm test` runs all of it apart from the WebKit run and the checks by hand, each test run with a database of its own, in local mode. No test touches Supabase or needs the internet, whether or not the Supabase settings are in `.env`, so CI needs no secrets. Every unit test takes under a second on this computer, because CI runs on a much slower machine.

- **Backend (pytest):** each stage-change rule (including the stage a deal is lost at, and clearing it on reopening), the funnel's counts and shares for a known set of deals, each delete rule with its counts, required-field checks, the main-contact-in-organization check, pipeline positions after moves, the dashboard figures for a known set of data, seed and clear (including that a cleared database stays empty after a restart), stage changes refusing deletes, and:
  - Tokens: no token, an expired one, a badly signed one and one from another project are refused with 401, and a good one is accepted, using keys the tests make themselves. The person comes from the token, never from the request. Supabase's key list is served by a stand-in on this computer to the same key-list client the app uses: kept, fetched again for a rotated key, at most once in 10 seconds, and 503 when it can't be fetched or used.
  - Who added what: who added and who last changed each kind of record, including through the rules (a won deal's contact, the contacts a deleted organization leaves) and not for a change of place in a column; the `people` table saved and brought up to date from tokens.
  - Search: part of a name, upper and lower case, accented capitals, `%` and `_`, the order, five of each kind and the totals.
  - Time zone: today, now and this month in a set zone, such as 23:30 in Toronto when it's already the next day in UTC, and the computer's clock without the setting.
  - Modes: local mode's commands ignore the Supabase settings in `.env` and the environment; Supabase mode stops at start when a setting is missing, when the key isn't a publishable one, and unless a stand-in for Supabase Auth on this computer says sign-ups are off; seed and clear never touch `DATABASE_URL`; the Host check in each mode; neither Supabase launch has an access log; and the sample data loaded only into a database Accountable has never started against, once when two starts overlap, and on the next start after one that stopped part way.
  - Migrations: they create exactly the tables in the code, keep the data already there, and render as Postgres SQL with no database, with row level security on every table.
- **Frontend (Vitest):** money and date formatting, late and overdue logic, the funnel and month-by-month calculations, form checks, the delete dialog's wording, the contrast of every text color on its backgrounds in both modes, reading and saving the theme choice (light when nothing or something unknown is stored, and when the browser won't store it), shown names and initials, the sign-in form's checks and messages, the menu, System following the device's setting and its changes, today and now in the team's time zone, with the browser in another zone that changes to summer time that night, and the search box's results and keys. Also a session that switches to another person, a refusal that arrives after the switch, Supabase Auth that can't be reached, a page whose data fails to fetch again with a form open, and a focus while a pipeline move is on its way. For phones and tablets: which layout a width gets, and a form kept through a change of layout; the bar, the sections menu and the search on the bar; the room a device's keyboard leaves for a dialog; what a tap shows in place of hovering; the Move list, the phone's stage chips and the stage on screen; and that no rule for small screens reaches the computer layout.
- **End to end (Playwright with Google Chrome):** every section and action in this spec that a browser can check, signed in as a made-up teammate through the sign-in form, including a drag on the pipeline that survives a refresh, each delete rule, marking a follow-up done from the dashboard and from a timeline, every screen with no console errors, both with the sample data and after clearing it, and in dark mode, and: signed out, every page shows the sign-in screen and the API refuses; a wrong password; signing out; a link opened while signed out leading to its page after signing in; "Added by" with a teammate's name, and "Sample data"; search finding an organization, a contact and a deal by part of a name in any case; and the theme menu switching the mode, the choice surviving a reload, and System following the device's setting.
  - Phones and tablets: with touch, at 375×667, 390×844, 820×1180 and 1180×820, no page scrolls sideways as a whole, with the sample data and with none; every section reached from the bar, with the phone's sections menu opened and closed; a record found with the search; every kind of record added, edited and deleted; the Name column still in view after a table is swiped across; and on the pipeline, a swipe on a card that scrolls and moves nothing, a deal moved with its Move button and one by press and hold, both still there after a refresh. Changing the window's width with a form open keeps what was typed. On every screen, form, dialog and menu, no word or figure is broken across lines, everything you tap is 44px high and text in fields is 16px. On the dashboard, a tap shows a funnel bar's details and a chart's figure, and the largest figures fit on one line.
- **In WebKit, Safari's engine (`npm run test:webkit`):** the same phone and tablet tests, apart from swiping and holding, which they do through Chrome's own controls. It runs when a change touches those layouts. WebKit is installed once, and again after a Playwright update, with `npx playwright install webkit`, then on Linux `npx playwright install-deps webkit`, which asks for a password.
- **By hand, on a real iPhone and iPad in Safari, at the Render address,** since no test has a real finger, keyboard or device to turn: sign in, open every page, add a record and delete it, move a deal both ways, swipe a table across, and turn the device with a form open. It runs on the team's real data, so use a record made for the purpose.
- **By hand, with `npm start` against Supabase,** since no test touches it: sign in with a real account and see your name and initials, add and change a record and see your name on it, search with capitals, move a card on the pipeline, and sign out.
