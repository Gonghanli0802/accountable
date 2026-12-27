# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It's a short summary of the whole product, with the terms every area uses and an index of the area files in `docs/specs/`, one per product area (such as `docs/specs/deals.md`). Together they describe the whole product as it stands today, and they're the authority on how Accountable behaves and looks. After `docs/spec.md`, read only the area files the current change touches
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: how to run the app, what's still open, and what's done on the change under way
- `docs/STATUS_ARCHIVE.md`: what was done on finished changes. Search it when you need something from it; don't read it at the start
- `docs/STANDARDS.md`: how code is written in this repo. Follow it whenever you write or change code
- `docs/REVIEW.md`: the review policy
- `docs/IMPROVE.md`: how to improve the harness. Follow it at Deploy, after the review fixes and before the merge

Update `docs/STATUS.md` when you finish a piece of work. When a new change starts, first move the finished one's entries to the end of `docs/STATUS_ARCHIVE.md`, and list what they leave open under "Still open from earlier changes"

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, named after its git branch, with its `intent.md` (what the change is for) and `plan.md` (how it gets built). A change also keeps the spec up to date on its branch, in the same change: every area file in `docs/specs/` that it affects, and `docs/spec.md` when the summary, the terms or the index change (a new area file goes in the index, and a new decision in its list). Then the spec describes the product as it will be once the change is merged.

Plan, Design, Build, Test, Review and Deploy are separate stages. Do only the one you're given, write it in `docs/STATUS.md`, then hand back: the person starts the next. In `plan.md`, Build's phases cover the code and its tests, and Test, Review and Deploy have sections of their own. Agents ran ahead of the person twice: dark mode went from Design into Build without their pick, and `adptive-view`'s plan put the last three stages inside Build, so the building agent carried on into them.

When a decision during the change alters something its documents already say (a mockup pick, an answer to a question, a review fix), update `intent.md`, `plan.md` and every area file it touches in the same step. Dark mode's spec and `multi-user`'s intent each kept a line that a later decision in the same change contradicted.

A change that alters how the product looks starts its Design stage with three different mockups in `docs/changes/<branch name>/mockups/`, each with Playwright screenshots of the dashboard and the pipeline beside it. The person picks one (or a mix) before the spec changes, and `docs/specs/design.md` records the choice under "Chosen mockup". Dark mode skipped this, the person didn't like the result, and the change had to go back to Design.

Only the person can judge how the product looks and whether it works by hand: a mockup, a screen, a walk-through. Show it to them (screenshots, or the running app) and write their verdict in `docs/STATUS.md`. Never record your own judgment as theirs, or use it as the reason to keep something they haven't seen. This went wrong twice: the MVP's STATUS counted the end-to-end tests as the walk-through, and dark mode's first build kept black panels because they looked fine to the agent.

When a subagent's report says it left part of its work undone, send it back for that part before you record the result. On `adptive-view`, `ui-check` hadn't looked at all its screenshots, and the `reviewer` had skipped the stylesheets and the tests.

Only read the current change's folder, the one named after the branch you're on. The other folders are the history of finished changes: their intents and plans are out of date, and the spec already describes what they did.

## Checks

Run `npm run check` before you call a piece of work finished. It stops at the first check that fails and exits non-zero, so it only passes if every check passes:

- Prettier and ESLint for the TypeScript (frontend and end-to-end tests), with the recommended TypeScript, React Hooks and accessibility rules
- ruff format and ruff check for the backend
- No function more complex than 15 (ESLint's `complexity`, ruff's `C901`)
- tsc for the frontend and ty for the backend
- gitleaks over the git history and every file in the repo (the git-ignored `.env` is allowed)
- `npm test`: backend unit tests (pytest), frontend unit tests (Vitest), then end to end (Playwright, in Chrome). The unit tests must cover at least 80% of the code (pytest: lines and branches together; Vitest: lines, statements, functions and branches each)

Don't change any file while `npm run check` is running: its result would be for the files as they were, and the end-of-turn hook would start its own check beside the end-to-end tests, which slows them until one fails.

`npm run check:quick` runs the same checks without the end-to-end tests: use it while you work. `npm run format` fixes the formatting (Prettier and ruff format).

Fix what a check finds; never weaken a rule (no disabling it, no lower threshold, no ignore comment) without asking the user first.

A test that fails and then passes on a re-run is still a finding. Search `docs/STATUS.md` and `docs/STATUS_ARCHIVE.md` for it first: if that test, or the same cause, failed before, fix the cause instead of running it again. Either way, write it in `docs/STATUS.md` with the test's name and its error.

Hooks run some of these for you:

- Before each commit (lefthook, `lefthook.yml`): formats the staged files, then runs lint, types and gitleaks on the staged changes. No tests, so it stays quick. `npm install` sets it up
- When a coding agent finishes a turn (`.claude/settings.json`): runs `npm run check:quick` and sends any failure back to the agent to fix. It blocks once, then lets the agent stop. It skips the check when no file has changed since the check last passed. If an `npm run check` you started is still on its quick checks, the hook waits for them first, and doesn't run them again if they passed on the same files (`scripts/check-quick.mjs`)
- Any edit to a `.env` file by a coding agent is blocked
- On every push to GitHub, to any branch (`.github/workflows/ci.yml`): gitleaks scans the repo first, then `npm run check:quick` runs. CI leaves out the end-to-end tests, so only a local `npm run check` runs them

`npm run test:webkit` runs the phone and tablet tests in WebKit, Safari's engine. It isn't part of `npm run check`: run it at Test when a change touches those layouts. On `adptive-view` it found two faults that the same tests in Chrome didn't.

To run a single test suite: `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`. The end-to-end tests use their own ports (8001, 5174) and database, so they're safe while `npm run dev` is running.

`npm start` runs Accountable in Supabase mode, on the team's real data, and its first start loads the sample data into Supabase. Never run it unless the person asks you to.
