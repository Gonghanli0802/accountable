# Plan: building the Accountable MVP

This plan builds what `docs/spec.md` describes, which delivers `docs/intent.md`. The look follows mockup 4 (`docs/mockups/4-combined.html` and its screenshots) and the brand skill. Where the plan and the spec disagree, the spec wins, and the plan gets fixed.

The work runs in eight phases. Each phase:

- ends with `npm test` passing, so nothing half-done carries forward;
- adds a line to `docs/STATUS.md` saying what now works;
- is a point where the student can commit. The build session leaves the commits to the student.

## Files that change

Only the docs and the mockups exist so far, so almost every file is new. `README.md`, `course/`, `community_contributions/` and `docs/mockups/` stay as they are.

The working folder has git-ignored files left over from checking out later course branches: `__pycache__` folders under `backend/` (compiled files with no source), a `data/` folder at the root, `.venv/` and `node_modules/`. Phase 1 deletes the `__pycache__` folders under `backend/`, so they can't be mistaken for code. It leaves the root `data/` alone, since the MVP's database lives in `backend/data/`. `npm install` and `uv sync` bring `node_modules/` and `.venv/` into line with the new lock files.

### Root

| File | What it holds |
|---|---|
| `package.json` | npm workspace (`frontend`). Scripts: `dev`, `dev:api`, `dev:web`, `test`, `test:backend`, `test:frontend`, `test:e2e`, `seed`, `clear`, and `postinstall` (runs `uv sync`). Dev dependencies: `concurrently`, `@playwright/test` |
| `package-lock.json` | npm lock file |
| `pyproject.toml`, `uv.lock`, `.python-version` | The Python 3.12 project. uv's build backend (`module-root = "backend"`) installs `backend/accountable` as a package, so `uv run python -m accountable.cli` works from the repo root with no path tricks. Dependencies: FastAPI, Uvicorn, SQLAlchemy, Alembic, Pydantic. Dev group: pytest, httpx. pytest settings point at `backend/tests` |
| `shared/stages.json` | The eight stages in order: key, name, short name (for the stage strip), usual probability, open or closed, color. This is the "one place" the spec asks for. The backend reads it at start-up and serves it at `GET /api/stages`. The frontend imports it at build time, so forms and the board never wait for it |
| `playwright.config.ts` | End-to-end tests in `e2e/`, run in the installed Chrome (`channel: "chrome"`), with one worker. It starts its own backend on port 8001 and frontend on port 5174, with `ACCOUNTABLE_DB_PATH` set to `e2e/.data/e2e.db`. It never reuses a running server, so the tests never touch your data |
| `.gitignore` | Add `e2e/.data/`. The database files are already ignored by `*.db` |
| `docs/STATUS.md` | How to install and run the app, then a line per phase |

Scripts:

- `dev`: `concurrently --kill-others --names api,web "npm:dev:api" "npm:dev:web"`.
- `dev:api`: `uv run uvicorn accountable.main:app --port 8000 --reload --reload-dir backend`.
- `dev:web`: `npm --workspace frontend run dev`.
- `test`: `npm run test:backend && npm run test:frontend && npm run test:e2e`.
- `seed`: `uv run python -m accountable.cli seed`.
- `clear`: `uv run python -m accountable.cli clear`.

### Backend (`backend/accountable/`)

The package has two levels:

- **The top level** holds what every future area of the Business OS will share: settings, the database, the clock, errors, migrations, the app and the commands.
- **One subpackage for each area.** The CRM is the first, in `crm/`. Later areas, such as invoices or books, become siblings of `crm/` with the same shape. They don't get folded into it.

Code inside `crm/` may use the top level, but the top level never imports from an area, apart from `main.py` and `cli.py`, which wire the areas in.

Data access uses SQLAlchemy Core throughout. The business rules are plain functions that take a database connection, so pytest calls them directly, without HTTP. The routes only check the request, call one of those functions inside a transaction, and shape the reply. There are no service, repository or base classes: plain modules and functions are enough at this size.

| File | What it holds |
|---|---|
| `__init__.py` | Empty |
| `config.py` | `database_url()`. It gives a SQLite URL for `ACCOUNTABLE_DB_PATH`, or for `backend/data/accountable.db` by default. That path is found relative to the package rather than the current folder. Everything opens the database through this URL, so moving to Supabase's Postgres later only changes this function |
| `clock.py` | `today()` and `now()` in the computer's local time. Everything else asks these, so tests can fix the date |
| `db.py` | The shared `MetaData`, the engine, and a `transaction()` context manager. The SQLite foreign-key setting is applied only when the URL is SQLite. Nothing else in the code is specific to SQLite |
| `errors.py` | `NotFound` (404), `RuleBroken` (409) and `FieldErrors` (422), with exception handlers. Every 422 has the same shape: `{"errors": {"field": "message"}}`. FastAPI's own validation errors are converted to this shape too |
| `migrations/env.py`, `migrations/script.py.mako`, `migrations/versions/0001_crm_tables.py` | Alembic, as an `alembic.ini` would set it up, but configured in code from `database_url()`, so there's no extra file at the root. The first migration creates the four CRM tables and their indexes |
| `upgrade.py` | `upgrade(url)` brings a database up to the latest migration. This is how the tables get created, now and after every later change to them |
| `main.py` | The FastAPI app. It mounts each area's router under `/api` and installs the error handlers. On start-up: if the database file doesn't exist, it creates it, upgrades it and loads the sample data. If the file does exist, it only upgrades it |
| `cli.py` | `seed` deletes every row and loads the sample data. `clear` deletes every row and keeps the tables. Both upgrade the database first. Each area provides its own `delete_all` and `load_sample` |
| `crm/__init__.py` | Empty |
| `crm/tables.py` | The four CRM tables, on the shared `MetaData` |
| `crm/stages.py` | Loads `shared/stages.json`. Provides `STAGES`, `OPEN_STAGES`, `usual_probability(stage)`, `is_open(stage)` and `stage_index(stage)` |
| `crm/schemas.py` | Pydantic models for every CRM request and reply. Field checks give messages written for people ("Enter a name", "Enter a valid email address"). Website clean-up adds `https://` |
| `crm/organizations.py`, `crm/contacts.py`, `crm/deals.py`, `crm/activities.py` | For each kind of record: list (with linked names and counts), get one (with linked records), create and update. `deals.py` also has `change_stage()`, which applies the six stage rules, and `move()`, which renumbers positions |
| `crm/deletes.py` | `preview(kind, id)` returns the counts. `delete(kind, id)` applies the delete rules table, in code |
| `crm/dashboard.py` | The figures, the six months, the funnel counts, the follow-ups in three groups, and recent activity |
| `crm/sample.py` | `load_sample(conn, today)` loads 6 organizations, 15 contacts, 12 deals and 30 activities. `delete_all(conn)` deletes the CRM's rows in an order the foreign keys allow |
| `crm/routes.py` | One `APIRouter` with every endpoint in the spec's API table. Each route is a few lines that call the functions above |

Backend tests are in `backend/tests/`: `conftest.py` and the files listed under Proof. They stay in one folder until a second area arrives. Then they move into `tests/crm/` and a folder for the new area.

### Frontend (`frontend/`)

The frontend follows the same split as the backend:

- **Shared:** `src/components/` and `src/lib/` hold what any area could use, such as the shell, buttons, dialogs, the table, the API client, money and dates.
- **The CRM:** `src/crm/` holds everything that knows about organizations, contacts, deals or stages.

A later area gets its own folder beside `src/crm/`.

| File | What it holds |
|---|---|
| `package.json` | React, React DOM, React Router 7, TanStack Query 5, TanStack Table 8, Recharts, `@dnd-kit/core`, `@dnd-kit/sortable`, React Hook Form, Zod, `@hookform/resolvers`, the Radix primitives (dialog, select, tooltip, checkbox), Sonner, `lucide-react`, date-fns, and the three Fontsource packages. Dev: Vite, `@vitejs/plugin-react`, TypeScript, Vitest |
| `index.html`, `vite.config.ts`, `tsconfig.json`, `tsconfig.node.json` | Port 5173 by default, read from `ACCOUNTABLE_WEB_PORT`. `strictPort` is on. `/api` is proxied to `ACCOUNTABLE_API_PORT` (8000 by default). The browser opens by itself unless `ACCOUNTABLE_E2E` is set. Vitest runs in Node, and its settings are in the same file |
| `src/main.tsx` | Fontsource imports, global styles, the Query client, the router and the Sonner toaster (bottom right, 4 seconds) |
| `src/App.tsx` | The shell and "Not found", plus the routes `src/crm/routes.tsx` provides. A later area adds its own routes and its rail items here |
| `src/styles/tokens.css`, `src/styles/global.css` | Every color, font, size, radius and shadow from the spec as CSS variables. Base type, tabular figures, focus ring, and reduced motion |
| **Shared** | |
| `src/lib/api.ts` | A `fetch` wrapper. It turns a 422 into field errors and a 404 or 409 into an `ApiError`. A network failure becomes the "Couldn't save…" message |
| `src/lib/money.ts` | `usd(48000)` gives `$48,000 USD`, `usdShort(40000)` gives `$40k` |
| `src/lib/dates.ts` | `todayISO()`, `formatDate` ("12 Dec 2026"), `isBefore(date, today)`, `whenLabel` ("2 hours ago", "Yesterday", then the date), and `greeting(hour)`. Dates stay as `YYYY-MM-DD` strings and are parsed with `parseISO` |
| `src/components/Shell.tsx`, `Rail.tsx`, `PageHeader.tsx` | The 84px Midnight rail with the "A" mark and a list of sections passed in, the main area, and each page's title, subtitle, back link and main button |
| `src/components/Button.tsx`, `Badge.tsx`, `Dialog.tsx`, `Select.tsx`, `Field.tsx`, `EmptyState.tsx` | `Button` covers primary, secondary, danger and icon-only (with tooltip and accessible label). `Badge` takes a background and text color. `Field` holds a label, an input and its error. Panels are a CSS class, not a component |
| `src/components/DataTable.tsx` | TanStack Table: a search box over the chosen columns, sorting by heading with an arrow, row actions, "No … yet" and "No matches for '…'" |
| `src/components/ConfirmDelete.tsx` | Shows a sentence it's given, a red button and Cancel. It knows nothing about the CRM |
| **CRM** (`src/crm/`) | |
| `routes.tsx` | The CRM's routes (`/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`) and its five rail items |
| `types.ts`, `queries.ts` | Types for every CRM reply, and the query and mutation hooks. After a change, they invalidate the queries it affects. The dashboard query always refetches when it opens. Moves run one at a time in a shared mutation scope |
| `stages.ts` | Reads `shared/stages.json`, and gives the badge text color for each stage (Midnight on light, white on dark) |
| `rules.ts` | `isLate(deal, today)`, `isOverdue(activity, today)`, `followUpGroup` (overdue, today, coming up, or not shown), and `isSetByHand(deal)` (its probability differs from its stage's usual one) |
| `funnel.ts` | `funnelView(counts)`. From the backend's counts, it works out each bar's width (40% to 100%), each chip's share moved on and number lost, and which chip is the biggest drop. The chip under a stage counts the deals lost at that stage, since those are the ones that didn't move on from it. The mockup counted them at the stage below |
| `months.ts` | Turns the six months from the dashboard into chart rows with short month labels |
| `board.ts` | `groupByStage(deals)`, `applyMove(deals, id, stage, index)` (the same renumbering as the backend, for the instant update) and `totals(deals)` |
| `deleteMessage.ts` | Writes the delete dialog's sentence and button label from a preview, leaving out zero counts and choosing singular or plural |
| `schemas.ts` | The Zod schemas for the four forms, with the same limits and messages as the backend |
| `forms/OrganizationForm.tsx`, `ContactForm.tsx`, `DealForm.tsx`, `ActivityForm.tsx` | React Hook Form with Zod, in a dialog. Server field errors show under their fields. In the deal form, the contact list only shows contacts of the chosen organization. Changing the stage fills in that stage's usual probability, and Won or Lost fills in today's close date |
| `Timeline.tsx` | Newest first, with an icon by type and the deal's name as a link in a contact's timeline. Edit, and delete except on stage changes. A follow-up's date and a done checkbox |
| `dashboard/Dashboard.tsx`, `Figures.tsx`, `Funnel.tsx`, `RevenueChart.tsx`, `WonLostChart.tsx`, `FollowUps.tsx`, `RecentActivity.tsx` | The three rows from the spec. The funnel is HTML bars with Radix tooltips. The two charts use Recharts |
| `pipeline/Pipeline.tsx`, `StageStrip.tsx`, `Column.tsx`, `DealCard.tsx` | The stage strip and totals, then the board with dnd-kit (pointer and keyboard sensors, and a droppable for each column so empty columns take drops), as in mockup 4 |
| `pages/Organizations.tsx`, `Organization.tsx`, `Contacts.tsx`, `Contact.tsx`, `Deals.tsx`, `Deal.tsx` | The three tables (Contacts with the status filter) and the three record pages |
| `*.test.ts` beside the file they test | See Proof |

### End-to-end tests (`e2e/`)

| File | What it holds |
|---|---|
| `e2e/fixtures.ts` | A `page` fixture that fails the test on any console error or warning, page error, or failed `/api` request. Helpers: `seed()` and `clear()` run the CLI against the test database. `dragCard()` presses, moves in small steps, and releases. `api` reads the test backend directly, so a test can compare what's on screen with the data |
| `e2e/*.spec.ts` | See Proof |

## Order of work

### Phase 1: Groundwork and the one command

1. Delete the leftover `__pycache__` folders under `backend/`.
2. Create `pyproject.toml` with `uv init` and `uv add`, the root `package.json` with the workspace and scripts, and the Vite React TypeScript app in `frontend/`.
3. Add `shared/stages.json`, `config.py`, `db.py`, `crm/tables.py`, Alembic with the first migration, `upgrade.py`, `main.py`, and `GET /api/stages` in `crm/routes.py`.
4. Add `tokens.css`, the Fontsource imports, the rail, the app shell, and every route with a placeholder page title.
5. Add one test each in pytest, Vitest and Playwright (the stages endpoint, `usd()`, and the rail's links). Set up `playwright.config.ts` and the console-error fixture now, so every later test has them.

**Done when:** after `npm install`, `npm run dev` starts both servers, opens the browser at the dashboard placeholder, and every rail link works. Ctrl+C stops both servers. `npm test` passes and leaves `backend/data/accountable.db` untouched.

### Phase 2: Backend rules and sample data

1. `clock.py`, `errors.py`, `crm/stages.py`, `crm/schemas.py`, and the record functions in `crm/organizations.py`, `contacts.py`, `deals.py` and `activities.py`, with no routes yet.
2. `deals.change_stage()` with the six rules, in this order: probability, stage-change activity, close date, customer, lost-at stage, and clearing lost-at on any move away from Lost. A stage change through `update()` uses the probability and close date in the request if it has them, and the rules' values if it doesn't (this is how the deal form lets the user change today's close date before saving). `move()` always uses the rules' values.
3. Positions: a new deal goes to the top of its column. `move()` takes the deal out of its old column, puts it at `index` in the new one, and renumbers both columns from 0.
4. The main contact must belong to the deal's organization, checked on create and on any edit that changes either one.
5. `crm/deletes.py`, with previews and deletes for all three kinds of record, each in one transaction.
6. `crm/sample.py`, `cli.py`, and seeding on start-up when the file is new.

**Done when:** the pytest files for rules, positions, deletes and sample data pass. `npm run seed`, then `npm run clear`, then starting the backend leaves the database empty.

### Phase 3: Backend API and the dashboard figures

1. The routes for every row of the spec's API table, with 404, 409 and 422 as the spec says.
2. List replies include linked names and counts: an organization's contacts, open deals and open pipeline; a contact's organization name; a deal's organization and contact names. The tables then need no extra requests.
3. `dashboard.py`:
   - The four figures, and last month's revenue won, for the change.
   - Six months of revenue won, deals won and deals lost, by close date, with zeros for empty months.
   - The funnel: for each open stage and Won, the deals that reached it, their total value, the deals still at that stage, and the deals lost at it.
   - Follow-ups not done that are overdue, due today or due in the next 7 days, soonest first, in three groups.
   - The 10 newest activities.

**Done when:** the API and dashboard tests pass, and each figure matches a small dataset worked out by hand with a fixed today.

### Phase 4: Frontend foundations

1. `src/lib/api.ts`, `src/crm/types.ts` and `src/crm/queries.ts`.
2. The plain functions in `src/lib/` and `src/crm/`, with their Vitest tests written alongside.
3. The shared components, `DataTable`, `ConfirmDelete`, and the four CRM forms.

**Done when:** the Vitest tests pass, and the rail and the page headers match mockup 4's screenshot at 1440px wide.

### Phase 5: Tables, record pages and activities

1. The Organizations, Contacts and Deals tables, with search, sorting, add, edit and delete. Contacts get the status filter with counts. Deals sort by stage in pipeline order, and late deals get the badge.
2. The three record pages with their linked records, "No organization" or "No contact" where a link is missing, and "Not found".
3. Timelines on contacts and deals: Log activity, edit, delete (not on stage changes), and the follow-up checkbox.
4. "Add contact" and "Add deal" on an organization's page, with the organization already chosen.

**Done when:** the end-to-end tests for records, deletes, record pages and activities pass.

### Phase 6: Pipeline

1. The stage strip and the open pipeline totals.
2. Eight 280px columns in a board that scrolls sideways, while the page itself doesn't.
3. Cards, as the spec and mockup 4 describe, including "Late" and "set by hand".
4. Dragging with dnd-kit, between and within columns, with the mouse and the keyboard. On a drop, `applyMove` updates the cached deals at once, so the cards and totals change before the server replies. A refused move puts the board back to the server's state and shows an error. Deals, the dashboard and the timelines are refetched after each move.
5. "Add deal" at the foot of each column.

**Done when:** the pipeline end-to-end tests pass, including the drop that survives a refresh, and the board matches `4-combined-pipeline.png` and `4-combined-pipeline-full.png`.

### Phase 7: Dashboard

1. The greeting and the date.
2. The four figures panel.
3. The funnel, with its chips, the biggest drop, its tooltips, and a click through to the Pipeline.
4. The line chart and the bar chart, with axis titles, tooltips in USD and a legend on the bar chart.
5. Follow-ups in three columns, with mark done.
6. Recent activity as a timeline.

**Done when:** the dashboard end-to-end tests pass, and the page matches `4-combined-dashboard.png` in layout, color and type. The sample data differs from the mockup's, so the figures will differ.

### Phase 8: Empty states and the full check

1. The empty states on every screen after `npm run clear`, including charts with zero values and their notes, and the welcome line on the empty dashboard.
2. The run instructions in `docs/STATUS.md`: install Node.js and uv, `npm install` once, `npm run dev` every time, and what `seed`, `clear` and `test` do.
3. `npm test` twice in a row, to catch tests that depend on order or on what an earlier run left behind.
4. Success criterion 8: use the app in Chrome the way a salesperson would. Go through every section and every action in the intent with DevTools open, and check each screen by eye at 1440px and at 1024px.

**Done when:** `npm test` passes twice, the walk-through finds nothing outstanding, and the console stays clean.

## Risks

1. **Ctrl+C on Windows.** `concurrently` with `uv run` may leave Uvicorn running on Windows, holding port 8000, and this machine (WSL) can't test that. To reduce the chance, `--kill-others` stops both servers when either one exits, and `strictPort` means a port that's still taken fails with a clear message instead of starting somewhere unexpected. `STATUS.md` says how to free the port. If it turns out to be a real problem, swap `concurrently` for a small Node script that stops the process tree with `taskkill /T`.
2. **The browser opening from WSL.** Vite's `open` usually reaches the Windows browser from WSL, but not always. The address is printed either way, and `STATUS.md` says to open it by hand if needed.
3. **First install needs the internet and uv.** `npm install` runs `uv sync`, which fails if uv isn't installed. It also downloads Python 3.12 if it's missing. `STATUS.md` lists both programs first. After the install, the app runs offline, with fonts bundled through Fontsource.
4. **Foreign keys and "no raw SQL".** SQLite ignores foreign keys unless each connection turns them on, and SQLAlchemy has no Core construct for that. One fixed `PRAGMA foreign_keys=ON` in the engine's connect event, applied only to SQLite, is the only SQL string in the project. Postgres enforces foreign keys by itself. The delete rules are written in code, not left to cascades, so they're correct even if foreign keys were off. A test checks that foreign keys are on.
5. **Two copies of "late" and "overdue".** The backend counts overdue follow-ups for the dashboard, and the frontend marks late deals in tables and on cards. Both use the same definitions from the spec's Terms, and both are tested with yesterday, today and tomorrow. Both run on the same computer, so they agree on what today is.
6. **Dates moving by a day.** In JavaScript, `new Date("2026-12-03")` is read as UTC, which is the day before for anyone west of Greenwich. Dates stay as `YYYY-MM-DD` strings, today's date comes from local parts, and parsing uses date-fns' `parseISO`.
7. **Sample dates near month ends.** "Two months ago" on 31 March has no 31st. `crm/sample.py` clamps to the last day of the month. A test loads the sample data for several dates (31 March, 1 January, 29 February, today) and checks that every won deal falls in the six-month window, the follow-up counts hold, and two deals are late.
8. **The funnel's numbers have to add up.** For every stage, reached = still here + lost here + reached at the next stage. A pytest test checks this on the sample data, and on deals that were reopened, deals moved from Won to Lost, and deals added straight into Lost (which aren't counted). The sample data must give 12, 11, 9, 8, 7, 5 and 4.
9. **Moves that race.** Two quick drags could reach the server out of order, and the instant update could show something the server never saved. Moves run one at a time in a shared mutation scope, and each one refetches the deals when it settles. A refused move restores the server's state.
10. **Dragging in Playwright.** dnd-kit waits for the pointer to move a few pixels before a drag starts, so Playwright's `dragTo` can miss it. `dragCard()` presses, moves in steps and releases. A second test drags with the keyboard, which doesn't depend on the mouse.
11. **Console warnings.** Criterion 8 needs a clean console, and the spec says no warnings either. Recharts warns when a chart's container has no size yet, and React warns about missing keys. Every chart sits in a box with a fixed height, and the end-to-end fixture fails a test on any warning, so these show up as they happen.
12. **End-to-end tests and changing data.** The sample data is relative to today, so its figures change from day to day. End-to-end tests compare the screen with the test backend's data rather than with fixed numbers, or they create their own records with unique names. Each spec file seeds the test database before it starts. Exact figures are tested only in pytest, with a fixed today. The tests run with one worker, so they don't trip over each other. Running them in parallel is an optional step later in the course.
13. **The riskiest step** is Phase 6. Dragging between columns, keeping each card where it was dropped, the instant totals, and putting things back after an error all have to work together. That's why `applyMove` and the backend's `move()` share one renumbering rule, and both are tested on their own before the board is built.

**Decided against:**

- **A database cascade for deletes.** The rules differ for each kind of record and need counts first, so they're clearer in code.
- **Recharts' funnel chart.** It draws trapezoids, with no room for the chips between stages. HTML bars match mockup 4 and are easier to label.
- **Component tests in jsdom.** The logic sits in plain functions in `src/lib/` and `src/crm/`, tested with Vitest. The screens are tested end to end in real Chrome.
- **A "set by hand" column.** A probability is set by hand exactly when it differs from its stage's usual one, so it's worked out rather than stored.
- **Pagination.** The data is small, so lists come back whole, and searching and sorting happen in the browser, as the spec says.
- **A custom dev script.** The spec names `concurrently`. Risk 1 says when to swap it out.
- **Creating tables with `create_all` at start-up.** It can't change a table that already exists. Once there's real data in the database, after `npm run clear`, the first new column would mean losing it or editing the file by hand. Alembic costs one folder and one migration now, and every later change is a new migration.
- **Service, repository or base classes, and a folder for each layer.** Each area is a handful of modules of plain functions. Layers can be added if an area grows enough to need them.
- **A version in the API path (`/api/v1`) and types generated from the OpenAPI schema.** Only our own frontend calls the API, and the two change together in the same commit.

## Proof

`npm test` runs everything below and fails if any test fails. Each layer has a database of its own: pytest uses a new temporary file for each test, and Playwright uses `e2e/.data/e2e.db`.

### Backend unit tests (pytest, `backend/tests/`)

- **`conftest.py`:** a temporary database for each test, a fixed today (`clock` patched to 15 Jun 2026), a test client, and small builders for each kind of record.
- **`test_stages.py`:** eight stages in order with the spec's probabilities, the six open stages, and `GET /api/stages`.
- **`test_stage_rules.py`:**
  - Every move takes the new stage's usual probability, replacing one set by hand.
  - Each move logs "Moved from A to B", linked to the deal and its main contact, or to the deal alone if it has no contact.
  - Moving to Won or Lost sets the close date to today. Through an edit, a close date given in the same request is kept.
  - Won makes the main contact a Customer. Won with no main contact changes no contact.
  - Lost records the stage it was lost at. Won to Lost records Procurement & Contracting.
  - Reopening keeps the close date, keeps the contact a Customer, and clears the lost-at stage. So does Lost to Won.
  - A deal added in a column takes that stage, logs nothing, and in Won or Lost follows rules 3 and 4.
  - A move within a column changes only positions and logs nothing.
- **`test_positions.py`:** moving to the top, the middle and the bottom of another column and within the same column, into an empty column, and with an index past the end. Positions in both columns run from 0 with no gaps or repeats. A new deal goes to the top.
- **`test_validation.py`:** each required field on each kind of record gives a 422 with a message for that field. Too-long text and a bad email are refused. A website gets `https://` when it's missing. A value below 0 or above 100,000,000 is refused, and so is a probability outside 0 to 100. A main contact from another organization is refused on create and on edit. A deal or contact left unlinked by a delete can still be read, but can't be saved until the link is chosen again.
- **`test_deletes.py`:** for each rule in the spec's table, the preview counts and then exactly what's deleted and what's kept:
  - An organization: its deals and their activities go. Its contacts stay with no organization, along with their own activities.
  - A contact: their activities with no deal go. Their deals stay with no main contact, and those deals' activities stay with the contact link removed.
  - A deal: every activity on it goes, stage changes included.
  - An activity goes on its own.
  - Deleting a stage change, or changing its type, gives a 409. Editing its description, date or follow-up works and doesn't change the deal's stage.
  - The preview's counts match what the delete then does.
  - Foreign keys are on.
- **`test_activities.py`:** an activity logged on a deal is linked to the deal's main contact at that moment, and keeps it when the deal's contact changes later. One logged on a contact is linked to the contact only. An activity needs a contact or a deal. The contact's timeline includes activities from their deals. Timelines are newest first, with ties broken by when they were created. Done can be set and cleared. An activity can't be moved to another contact or deal.
- **`test_api.py`:** every endpoint in the spec's table answers with the right status, and 404 for a record that doesn't exist. List replies include the linked names and counts. `POST /api/deals/{id}/move` returns the deal with its new stage, probability and position.
- **`test_dashboard.py`**, with a small dataset worked out by hand:
  - Revenue won this month and last month.
  - The open pipeline value, and expected revenue rounded to the dollar.
  - The overdue follow-up count.
  - Six months of revenue won, deals won and deals lost, with zeros for empty months and nothing from seven months ago.
  - The funnel's reached, still here, lost here and value for each stage, and the reached = still here + lost here + next stage check.
  - Follow-ups grouped as overdue, today and coming up, soonest first. Done ones and those more than 7 days away are left out.
  - The 10 newest activities, stage changes included.
  - An empty database gives zeros and empty lists.
- **`test_sample.py`:**
  - 6 organizations, 15 contacts (6 leads, 4 qualified, 5 customers) and 12 deals (one in each open stage, 4 won, 2 lost at Follow-up Intro Call and at Pilot & Results). Also 30 activities.
  - Values between $10,000 and $150,000. One organization with no deals, and one open deal with a probability set by hand.
  - The main contacts of won deals are customers, and every main contact belongs to their deal's organization.
  - Exactly two late deals. Follow-ups: four overdue, three due within 7 days, two done.
  - The funnel gives 12, 11, 9, 8, 7, 5, 4.
  - The same checks hold for several load dates (risk 7).
- **`test_cli.py`:**
  - A new database file is created with the sample data when the app starts.
  - `seed` replaces changed data with the sample data.
  - `clear` leaves the tables with no rows, and starting the app again leaves them empty.
  - Data written through one engine is there when a new engine opens the same file, as after a restart.
- **`test_migrations.py`:**
  - Upgrading an empty database creates exactly the tables, columns and indexes in the metadata, so the migrations and `crm/tables.py` never drift apart.
  - Upgrading twice changes nothing.

### Frontend unit tests (Vitest, beside the files they test)

- **`lib/money.test.ts`:** `$48,000 USD`, `$0 USD`, a large value with commas, and `$40k` and `$1.2M` on chart ticks.
- **`lib/dates.test.ts`:**
  - `formatDate` gives "12 Dec 2026", and a `YYYY-MM-DD` date never shows as the day before.
  - `whenLabel` for minutes, hours, yesterday and older.
  - `greeting` at 9, 14 and 19.
- **`crm/rules.test.ts`:**
  - Late: open with a close date before today. Not late on the close date itself or for Won or Lost.
  - Overdue: not done, with a follow-up date before today.
  - Follow-up groups at yesterday, today, 7 days ahead and 8 days ahead.
  - `isSetByHand` is true only when the probability differs from the stage's usual one.
- **`crm/funnel.test.ts`:**
  - Widths are 40% for none and 100% for the most, scaled in between.
  - Chips show the share moved on and the number lost.
  - The biggest drop is the lowest share. On a tie, it's the earlier stage. There's none when nothing dropped.
  - A stage after one with no deals gets no share.
  - A chip sits under a stage's bar. It shows the share of that stage's deals that reached the next stage, and how many were lost at that stage. "· 0 lost" is left out. With the sample data's counts, the first chip says "↓ 92% moved on" and the chip under Pilot & Results says "↓ 71% moved on · 1 lost" and is the biggest drop.
- **`crm/months.test.ts`:** six rows with short month labels, oldest first, with zeros kept.
- **`crm/board.test.ts`:**
  - `applyMove` gives the same positions as the backend for the same cases as `test_positions.py`.
  - `totals` leaves out Won and Lost and rounds expected revenue.
  - `groupByStage` returns all eight columns, empty ones included, in position order.
- **`crm/schemas.test.ts`:** each form's required fields and limits, with the same messages as the backend. The deal form needs a main contact and an organization.
- **`crm/deleteMessage.test.ts`:** the spec's example sentence word for word. Zero counts are left out, "1 deal" and "2 deals" are worded correctly, and the button is labeled for each kind of record.

### End-to-end tests (Playwright in Google Chrome, `e2e/`)

Every test fails on a console error or warning, or on a failed `/api` request. The number in brackets is the success criterion in `docs/intent.md` that the test checks.

- **`start.spec.ts` (1):** `/` shows the dashboard with sample data. Every section from the rail shows sample data. A refresh on a record page stays on it.
- **`organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` (2, 3):** for each table:
  - Add a record, find it with the search box, and sort by a column both ways.
  - Edit it, refresh, and see the change.
  - Leave out each required field and see its message under the field, with what was typed kept.
  - Contacts: the status filter shows the right rows and counts, together with the search.
  - Deals: sorting by stage follows the pipeline order, and a late deal shows "Late".
  - Deal form: the contact list only shows the chosen organization's contacts.
- **`deletes.spec.ts` (2):** for each of the three delete rules, the dialog shows the right sentence and counts. After the delete, the linked records are deleted or kept as the dialog said. "No organization" and "No contact" show where links were removed, and the form asks for one at the next edit. Cancel deletes nothing.
- **`record-pages.spec.ts` (3):** each page shows its linked records as working links. An organization's page adds a contact and a deal with the organization already chosen. An unknown id shows "Not found" with a link back.
- **`pipeline.spec.ts` (4):**
  - Dragging a card to another column updates its stage and probability, in the Deals table too.
  - Dragging to Won sets the close date to today and makes the main contact a Customer.
  - Dragging to Lost shows "Lost at …" on the deal's page.
  - A card dropped higher in its own column, and one dropped in the middle of another column, are still there after a refresh.
  - The board's and the column's totals change before the move's reply arrives. The test holds back the reply to check this.
  - A move the server refuses puts the card back and shows an error.
  - A deal added in a column starts at that stage, at the top.
  - Late deals show "Late". A keyboard drag works.
- **`activities.spec.ts` (5):**
  - An activity logged on a contact appears at the top of their timeline.
  - One logged on a deal appears in the deal's timeline and in the main contact's timeline.
  - A pipeline move adds "Moved from … to …" to both timelines. It can be edited, and it has no delete button.
  - An activity can be edited and deleted.
  - A follow-up marked done in a timeline leaves the dashboard.
- **`dashboard.spec.ts` (6, 7):**
  - The four figures match totals worked out from the test backend's data.
  - Moving a deal to Won raises revenue won this month by its value.
  - A new follow-up due tomorrow appears under "Coming up". Marking one done on the dashboard removes it, and it shows as done in its timeline.
  - The funnel, the line chart and the bar chart are all there, and hovering a chart shows a figure in USD.
  - Clicking the funnel opens the Pipeline.
  - Recent activity shows the newest entry first.
- **`empty.spec.ts` (2):** after `clear`, every screen loads with its empty state and no console errors. An organization, a contact, a deal and an activity can be added from empty, and the dashboard reflects them. `seed` then brings the sample data back.

### Checks by hand (criteria 7 and 8)

- At the end of Phases 6 and 7, screenshot the dashboard and the pipeline with Playwright at 1440px, and compare them with mockup 4's screenshots.
- At the end of Phase 8, walk through the whole app in Chrome as a salesperson, with DevTools open: every section and every action in the intent, each screen checked by eye, and no console errors. Write what was checked in `docs/STATUS.md`.
