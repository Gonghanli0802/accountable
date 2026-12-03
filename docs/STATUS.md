The project has not yet started.

- 2026-11-30: `docs/intent.md` refined after an interview. Added delete rules, required fields, stage probabilities, Won/Lost behaviour, activity linking, sample data size and a command to clear the database.
- 2026-11-30: Replaced the generic pipeline stages with our own eight (Intro Call → … → Won / Lost), with their probabilities; the board scrolls sideways.
- 2026-11-30: Sample data themed on our customers (community clinical exercise programs, deals $10k–$150k); added `npm run clear` to `docs/TECH_STACK.md`.
- 2026-11-30: Wrote `docs/spec.md` with the MVP's requirements and design, following the brand skill. It opens with 12 concerns, each with a proposed answer, for review.
- 2026-11-30: Answered all 12 concerns in `docs/spec.md`. The funnel now counts lost deals at the stage they were lost (`lost_at_stage` on deals), so it shows where deals drop out. Stage-change entries can be edited but not deleted, and the dashboard shows follow-ups due in the next 7 days.
- 2026-12-03: Three mockups of the dashboard and pipeline in `docs/mockups/` (1 Calm, 2 Midnight, 3 Editorial), sharing sample data in `data.js`, with screenshots beside each: dashboard, pipeline at 1440px, and the full eight-column board.
- 2026-12-03: Mockup 4 (`docs/mockups/4-combined.html`): mockup 2's rail, funnel, charts, follow-ups, recent activity and pipeline, with mockup 3's four figures in place of the dark top panel.
- 2026-12-03: Chose mockup 4. Recorded the choice and the reasons in `docs/spec.md` ("Chosen mockup"), and updated its layout, dashboard, pipeline, color and chart sections to match. The header search box is left out.
- 2026-12-03: Wrote `docs/plan.md`: the files that change, eight phases of work, the risks (and what was decided against), and the proof (pytest, Vitest and Playwright tests mapped to the success criteria). The backend and frontend put the CRM in its own `crm` folder beside shared code, ready for later areas, and the tables come from Alembic migrations (`docs/spec.md` updated to match). No code yet.
