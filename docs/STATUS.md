## How to run Accountable

You need two programs installed first:

1. **Node.js** 24 or later (the current LTS is 26): https://nodejs.org
2. **uv**, which runs the Python backend and installs Python 3.12 for it if needed: https://docs.astral.sh/uv/getting-started/installation/

Then, in this folder:

- `npm install`, once. It installs the frontend's packages and runs `uv sync` for the backend's (this step needs the internet; after it, the app runs offline).
- `npm run dev`, every time. It starts the backend (http://localhost:8000) and the frontend (http://localhost:5173) together and opens the dashboard in your browser. If the browser doesn't open (it sometimes doesn't from WSL), go to http://localhost:5173 yourself. Ctrl+C stops both.

The first start creates the database at `backend/data/accountable.db` and fills it with sample data.

Other commands:

- `npm run seed` deletes everything and loads the sample data again.
- `npm run clear` deletes everything and leaves the database empty. It stays empty when you start the app again.
- `npm test` runs every test: backend (pytest), frontend (Vitest) and end to end (Playwright, in your installed Google Chrome). The end-to-end tests start their own servers on ports 8001 and 5174 with their own database (`e2e/.data/e2e.db`), so they never touch your data and can run while `npm run dev` is running.

`seed` and `clear` work whether or not the app is running; refresh the page to see the change.

**If a port is taken.** `npm run dev` stops with a clear message if port 8000 or 5173 is already in use, rather than starting somewhere unexpected. Usually it's an earlier Accountable that didn't stop. On Mac or Linux, `lsof -i :8000` shows what holds the port, and `kill <PID>` stops it. On Windows, `netstat -ano | findstr :8000` shows the PID, and `taskkill /PID <PID> /F` stops it.

## Progress


- 2026-11-30: `docs/intent.md` refined after an interview. Added delete rules, required fields, stage probabilities, Won/Lost behaviour, activity linking, sample data size and a command to clear the database.
- 2026-11-30: Replaced the generic pipeline stages with our own eight (Intro Call → … → Won / Lost), with their probabilities; the board scrolls sideways.
- 2026-11-30: Sample data themed on our customers (community clinical exercise programs, deals $10k–$150k); added `npm run clear` to `docs/TECH_STACK.md`.
- 2026-11-30: Wrote `docs/spec.md` with the MVP's requirements and design, following the brand skill. It opens with 12 concerns, each with a proposed answer, for review.
- 2026-11-30: Answered all 12 concerns in `docs/spec.md`. The funnel now counts lost deals at the stage they were lost (`lost_at_stage` on deals), so it shows where deals drop out. Stage-change entries can be edited but not deleted, and the dashboard shows follow-ups due in the next 7 days.
- 2026-12-03: Three mockups of the dashboard and pipeline in `docs/mockups/` (1 Calm, 2 Midnight, 3 Editorial), sharing sample data in `data.js`, with screenshots beside each: dashboard, pipeline at 1440px, and the full eight-column board.
- 2026-12-03: Mockup 4 (`docs/mockups/4-combined.html`): mockup 2's rail, funnel, charts, follow-ups, recent activity and pipeline, with mockup 3's four figures in place of the dark top panel.
- 2026-12-03: Chose mockup 4. Recorded the choice and the reasons in `docs/spec.md` ("Chosen mockup"), and updated its layout, dashboard, pipeline, color and chart sections to match. The header search box is left out.
- 2026-12-03: Wrote `docs/plan.md`: the files that change, eight phases of work, the risks (and what was decided against), and the proof (pytest, Vitest and Playwright tests mapped to the success criteria). The backend and frontend put the CRM in its own `crm` folder beside shared code, ready for later areas, and the tables come from Alembic migrations (`docs/spec.md` updated to match). No code yet.
- 2026-12-03: Phase 1 of `docs/plan.md`, groundwork. `pyproject.toml` (Python 3.12, uv, `backend/accountable` as a package), the root `package.json` with the `frontend` workspace and every script, `shared/stages.json`, the backend core (config, database, the four CRM tables through an Alembic migration, `GET /api/stages`), and the Vite React app with the brand tokens, bundled fonts, the Midnight rail and a placeholder page for every route. One test each in pytest, Vitest and Playwright; `npm test` runs all three, with the end-to-end tests on ports 8001 and 5174 and their own database. Leftover `__pycache__` folders under `backend/` removed. `httpx2` replaces `httpx` for pytest's test client, since Starlette now warns about `httpx`.
- 2026-12-03: Phase 2, backend rules and sample data. Field checks with messages written for people, the record functions for organizations, contacts, deals and activities, the six stage rules, pipeline positions, the main-contact-in-organization check, the delete rules with their previews, the sample data (6 organizations, 15 contacts, 12 deals, 30 activities, dated from the day it's loaded), `npm run seed` and `npm run clear`, and filling a new database on start-up. A cleared database stays empty after a restart.
- 2026-12-03: Phase 3, the backend API and dashboard figures. Every endpoint in the spec's API table, with 404, 409 and 422 (always `{"errors": {"field": "message"}}`). Lists include linked names and counts. `GET /api/dashboard` gives the four figures, six months of wins and losses, the funnel (reached, still here, lost here, value), follow-ups in three groups, and the 10 newest activities. 132 pytest tests, including a dashboard dataset worked out by hand.
- 2026-12-03: Phase 4, frontend foundations. The API client (field errors from a 422, "Couldn't save…" when the backend can't be reached), the query and mutation hooks, money and date formatting, the late, overdue and follow-up rules, the funnel's bars and chips, the month rows, the board's moves and totals (the same renumbering as the backend), the delete dialog's wording, and the Zod form checks with the backend's messages, all with Vitest tests. The shared button, badge, dialog, select, field, table and delete-confirmation components, and the four CRM forms. The rail and page headers match mockup 4 at 1440px (without the header search box, as the spec says).
- 2026-12-03: Phase 5, tables, record pages and activities. The Organizations, Contacts and Deals tables with search, sorting by heading, add, edit and delete (Contacts with the status filter and its counts; Deals sorted by stage in pipeline order, with "Late" on late deals). The three record pages with their linked records, "No organization" or "No contact" where a delete removed a link, and "Not found" for an unknown id. Timelines on contacts and deals: log, edit, delete (not stage changes), and the follow-up checkbox. "Add contact" and "Add deal" on an organization's page start with the organization chosen. End-to-end tests for the tables, the delete rules, the record pages and activities.
- 2026-12-03: Phase 6, the pipeline. The stage strip with counts and the open pipeline's totals, eight 280px columns in a board that scrolls sideways (the page doesn't), cards with "Late" and "set by hand", and dragging with dnd-kit between and within columns, by mouse and by keyboard (Space to lift, arrows, Space to drop, Escape to cancel, Enter to open). A drop updates the cards and totals at once, before the server replies; a refused move puts the board back with a message. "Add deal" at the foot of each column. Matches `4-combined-pipeline.png` and `4-combined-pipeline-full.png`.
- 2026-12-03: Phase 7, the dashboard. The greeting and date, the four figures (with the change from last month and the oldest overdue date), the funnel with its "moved on" chips, the biggest drop in Raspberry, tooltips and a click through to the Pipeline, the revenue line chart and the won-and-lost bar chart (Recharts, axis titles, USD tooltips, legend), follow-ups in three columns with mark done, and recent activity as a timeline. Matches `4-combined-dashboard.png` in layout, color and type; the figures come from the real sample data.
- 2026-12-03: Phase 8, empty states and the full check. Every screen has its empty state after `npm run clear` (the welcome line on the dashboard, charts with zero values and their notes, "No follow-ups due", "No activity yet", "No organizations yet" with its button, "No deals" in each pipeline column), and records can be added from empty. `npm test` passed twice in a row (132 pytest, 68 Vitest, 55 Playwright end-to-end tests in Chrome). The end-to-end tests fail on any console error or warning, so the console stayed clean throughout.
  Walk-through: every section and action in the intent was used in Chrome through the end-to-end tests (adding, editing, searching, sorting, filtering and deleting each kind of record, logging and editing activities, marking follow-ups done from a timeline and from the dashboard, dragging on the pipeline by mouse and keyboard, the funnel click-through), and each screen was checked by eye at 1440px and 1024px. Fixed along the way: the Deals table widened the page at 1024px (a test now checks no screen scrolls sideways at that width), and the funnel's longest label was cut off on narrow bars.
  Known gaps: the white text on the two darkest stage pills (Pilot & Results, Procurement & Contracting) has a contrast of about 3.5:1 and 4:1, under WCAG AA's 4.5:1 for small text. The stage colors are fixed by the spec, so this needs a decision. Ctrl+C on Windows (plan, risk 1) can't be tested from this WSL machine.
- 2026-12-04: Checked that `npm test` runs all three suites and exits non-zero if any test fails (a deliberately failing pytest stopped it with exit code 1). Added a Testing section to `AGENTS.md`. `npm test` passed: 132 pytest, 68 Vitest, 55 Playwright.
- 2026-12-04: Compared the running app with mockup 4 in Chrome through Playwright, at 1440px (dashboard, pipeline, and the full board at 2700px). The pipeline already matched. On the dashboard: the funnel now fills its row beside the two charts, and follow-ups fill theirs beside recent activity; chart ticks use JetBrains Mono; the revenue chart writes this month's figure ("$54,000 USD") beside its latest point. Left as they are, on purpose: the header search box (the spec leaves it out), Won bars in Sea Green (the spec says so; the mockup used a darker green), the "Deals" axis title, short money with one decimal (`$2.4k`, tested), and the Lucide Orgs and Pipeline icons, which differ a little from the mockup's hand-drawn ones. `npm test` passed.
- 2026-12-04: Walk-through by hand (success criterion 8): the user went through the app in a real browser and judged it acceptable for the MVP. The Phase 8 walk-through above was only the end-to-end tests, which the criterion says isn't enough on its own.
- 2026-12-04: Review of the `mvp` branch against `docs/review.md` (bugs, security, matches spec and plan). `npm test` passed. Issues found:
  - Important: STATUS said the walk-through was done through the end-to-end tests; criterion 8 needs a person (now done, above).
  - Spec and plan: short money without "USD" on the pipeline column totals and funnel bars (`$96k`, `$0`); stage pill contrast under WCAG AA for Pilot Planning & Pricing (4.26:1), Pilot & Results (3.49:1) and Procurement & Contracting (3.96:1); replies aren't Pydantic models; the stage keys written out again in `frontend/src/crm/types.ts` and `schemas.ts` instead of coming from `shared/stages.json`; `migrations/env.py` imports from the `crm` area (only `main.py` and `cli.py` may); the activity delete dialog doesn't name the activity; `.mcp.json` runs `@playwright/mcp@latest` without a fixed version.
  - Backend: ids too big for SQLite give 500 instead of 404 or 422; a non-text stage on a deal edit gives 500; an empty stage on a deal edit moves the deal to Intro Call and keeps the old probability; reads before the first write in a transaction aren't isolated, so two moves at once can give duplicate positions; `"--5"` as a value gives a Python error message instead of "Enter a whole number of dollars".
  - Frontend: changing a deal's stage in the form and changing it back still resets the probability and close date; the form refuses emails the backend accepts (`josé@example.com`); `/deals/abc` shows "Couldn't load" instead of "Not found"; logging an activity on a deal or contact deleted in another tab says "Couldn't save. Check that Accountable is running"; a deleted record can show again from the cache on Back; a refused move can misplace the move queued behind it; short money rounds to `$1000k` instead of `$1M`; a failed load says "Couldn't save"; dropping a card on its own column's heading does nothing.
  - Security: no Important findings. The API doesn't check the Host header (DNS rebinding could reach it from a web page).
- 2026-12-04: Fixed every issue from the review above.
  - Money: pipeline column totals and funnel bars now show the currency (`$96k USD`, `$0 USD`), and short money moves up a unit instead of writing `$1000k` (`$1M`, then `$1B`).
  - Stage colors: Pilot Planning & Pricing `#49ACCD`, Pilot & Results `#1A7EA0` and Procurement & Contracting `#0E7192` (was Cerulean), so every stage badge passes WCAG AA (4.6:1 or more) and the ramp still runs light to dark. `docs/spec.md` updated. A Vitest test checks the contrast of every badge. This closes the contrast gap noted in Phase 8.
  - Replies: every endpoint has a Pydantic reply model in `crm/schemas.py`.
  - Stage keys: the deal form's check reads them from `shared/stages.json`. The `StageKey` type still lists them, as TypeScript can't read literal types from JSON, and a test checks the two agree.
  - `migrations/env.py` gets the tables by importing `cli.py`, which wires in the areas, not `crm` directly.
  - The activity delete dialog names the activity: `Delete the activity "Called about the pilot"?`, cut short at 60 characters.
  - `.mcp.json` pins `@playwright/mcp@0.0.86`.
  - Backend:
    - An id SQLite can't store gives 404 in the address and "Choose an organization", "Choose a deal" and so on in a request.
    - An edit with an empty or non-text stage gives 422 "Choose a stage". A new deal with no stage still starts at Intro Call.
    - `"--5"` gives "Enter a whole number of dollars".
    - Transactions on SQLite run one at a time, behind a lock in `db.py`, so two moves at once can't undo each other. No new SQL string: the `PRAGMA` is still the only one.
    - The API refuses Host headers other than `localhost` and `127.0.0.1`.
  - Frontend:
    - Choosing a deal's own stage again in the form puts back its probability and close date.
    - The form accepts any email address the backend accepts.
    - `/deals/abc` shows "Not found".
    - Logging an activity on a deal or contact deleted elsewhere says to refresh the page.
    - A deleted record is dropped from the cache once its page closes, so Back shows "Not found".
    - A refused move skips the moves queued behind it, rather than sending places worked out on a board that never existed.
    - Failed loads say "Couldn't load".
    - Dropping a card on its own column's heading puts it at the bottom, as in other columns.
  - Tests: new pytest file `test_bad_requests.py`, which includes a test of simultaneous moves that fails without the lock. Added Vitest tests for money, stages, emails and the delete message. Added end-to-end tests for addresses that can't be ids, Back after a delete, and putting back a deal's own stage. `npm test` passed: 160 pytest, 73 Vitest, 59 Playwright.
  - Not changed: the agent rule in `.claude/settings.json` blocks only `Read(./.env)`. Permission settings are left to the user.
