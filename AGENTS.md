# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` before you call a piece of work finished. It runs every test in order: backend unit tests (pytest), frontend unit tests (Vitest), then end to end (Playwright, in Chrome). It stops at the first suite that fails and exits non-zero, so it only passes if all of them pass. To run a single suite: `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`. The end-to-end tests use their own ports (8001, 5174) and database, so they're safe while `npm run dev` is running.
