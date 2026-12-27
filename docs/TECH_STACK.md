This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data with SQLAlchemy Core and no raw SQL, apart from the two statements SQLAlchemy has no construct for (SQLite's foreign keys pragma and Postgres's row level security): in a local SQLite file in local mode, and in Postgres on Supabase in Supabase mode. It fills a new database with the sample data.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Accountable runs in two modes. Local mode is for building and trying it: SQLite, and three made-up teammates who sign in with `sample-password`. Supabase mode is the team's real Accountable: Supabase provides sign-in (Supabase Auth) and the database (Postgres), and the app is deployed to Render as one web service, from `render.yaml`, where FastAPI serves the built frontend and the API.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, in local mode
- `npm start` builds the frontend and runs Accountable in Supabase mode on this computer, with the settings in `.env` (see `.env.example`). It works on the team's real data
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the local database to the sample data
- `npm run clear` empties the local database completely. Neither ever touches Supabase

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running. `npm run test:webkit` runs the phone and tablet ones in WebKit, Safari's engine.

The tests use a database of their own, so running them never changes your data.
