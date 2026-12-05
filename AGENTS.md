# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands today, and it's the authority on how Accountable behaves and looks
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: how code is written in this repo. Follow it whenever you write or change code
- `docs/REVIEW.md`: the review policy

Update `docs/STATUS.md` when you finish a piece of work

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, named after its git branch, with its `intent.md` (what the change is for) and `plan.md` (how it gets built). A change also updates `docs/spec.md` on its branch, so the spec describes the product as it will be once the change is merged.

Only read the current change's folder, the one named after the branch you're on. The other folders are the history of finished changes: their intents and plans are out of date, and `docs/spec.md` already describes what they did.

## Testing

Run `npm test` before you call a piece of work finished. It runs every test in order: backend unit tests (pytest), frontend unit tests (Vitest), then end to end (Playwright, in Chrome). It stops at the first suite that fails and exits non-zero, so it only passes if all of them pass. To run a single suite: `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`. The end-to-end tests use their own ports (8001, 5174) and database, so they're safe while `npm run dev` is running.
