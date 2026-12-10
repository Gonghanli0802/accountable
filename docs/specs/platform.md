# Spec: Platform

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Decisions

### Decision 8: One documented command on a fresh computer

Before `npm run dev` can work, the computer needs Node.js and uv, and `npm install` has to run once.

*Decided:* `docs/STATUS.md` lists the two programs to install, and then two commands: `npm install` (once, which also runs `uv sync` through a `postinstall` script) and `npm run dev` (every time). From then on, starting the app is the one command. `npm run dev` opens the dashboard in the browser by itself.

## Architecture

```
Browser ── React app (Vite, port 5173) ──/api──► FastAPI (port 8000) ──► SQLite file
```

- **Frontend** in `frontend/`: React, TypeScript and Vite. Vite's dev server passes `/api` requests to the backend, so the browser talks to one address.
- **Backend** in `backend/`: FastAPI, with the data access in SQLAlchemy Core (table definitions and query builders, no raw SQL), and Pydantic models for the requests and replies. Business rules (stage changes, deletes, the dashboard figures) live in plain Python functions that the routes call, so pytest can test them without HTTP.
- **Database:** one SQLite file at `backend/data/accountable.db`, which git ignores. The path can be changed with the `ACCOUNTABLE_DB_PATH` environment variable, which the tests use to get a database of their own. Foreign keys are turned on. Transactions run one at a time, behind a lock, so two moves at once can't undo each other.
- **Code areas:** the CRM lives in its own `crm` folder in both the backend and the frontend, beside shared code, ready for later areas of the Business OS.
- **Local only:** the API refuses Host headers other than `localhost` and `127.0.0.1`, so a web page can't reach it through DNS rebinding.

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
| Dialogs, menus, tooltips, selects | Radix UI primitives |
| Short messages | Sonner |
| Icons | Lucide |
| Dates | date-fns |
| Fonts | Fontsource |
| Running backend and frontend together | concurrently |
| Backend server | Uvicorn |

## API

JSON, under `/api`. Dates are `YYYY-MM-DD`, and dates with times are ISO 8601. Lists come back whole (the data is small), with linked names included so the tables need no extra requests.

Each area file lists its own routes, under API.

Every reply has a Pydantic model. Replies use 404 for a record that doesn't exist (including an id too big to store), 422 for a failed check, always as `{"errors": {"field": "message"}}`, and 409 when a request breaks a rule, such as deleting a stage change. A linked id in a request that can't exist gives 422 with "Choose an organization", "Choose a deal" and so on.

## Database

Each area file lists its own table's columns, under Database table.

Indexes on every foreign key and on `(stage, position)`. The tables are created and changed through migrations (Alembic), which the backend runs when it starts, so a later change to a table keeps the data already in it.

## Commands

As in `docs/TECH_STACK.md`: `npm run dev`, `npm test`, `npm run seed`, `npm run clear`, with `npm install` once beforehand (decision 8). `seed` and `clear` work whether or not the app is running, and the app shows the new data after a refresh.

## Testing

As in `docs/TECH_STACK.md`, `npm test` runs all of it, each test run with a database of its own.

- **Backend (pytest):** each stage-change rule (including the stage a deal is lost at, and clearing it on reopening), the funnel's counts and shares for a known set of deals, each delete rule with its counts, required-field checks, the main-contact-in-organization check, pipeline positions after moves, the dashboard figures for a known set of data, seed and clear (including that a cleared database stays empty after a restart), and stage changes refusing deletes.
- **Frontend (Vitest):** money and date formatting, late and overdue logic, the funnel and month-by-month calculations, form checks, the delete dialog's wording, reading and saving the light or dark choice (light when nothing or something unknown is stored, and when the browser won't store it), and the contrast of every text color on its backgrounds in both modes.
- **End to end (Playwright with Google Chrome):** every section and action in this spec that a browser can check, including a drag on the pipeline that survives a refresh, each delete rule, marking a follow-up done from the dashboard and from a timeline, the light and dark toggle switching the mode and the mode surviving a reload, and every screen with no console errors, both with the sample data and after clearing it, and in dark mode.
