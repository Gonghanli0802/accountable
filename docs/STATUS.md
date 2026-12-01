The project has not yet started.

- 2026-11-30: `docs/intent.md` refined after an interview. Added delete rules, required fields, stage probabilities, Won/Lost behaviour, activity linking, sample data size and a command to clear the database.
- 2026-11-30: Replaced the generic pipeline stages with our own eight (Intro Call → … → Won / Lost), with their probabilities; the board scrolls sideways.
- 2026-11-30: Sample data themed on our customers (community clinical exercise programs, deals $10k–$150k); added `npm run clear` to `docs/TECH_STACK.md`.
- 2026-11-30: Wrote `docs/spec.md` with the MVP's requirements and design, following the brand skill. It opens with 12 concerns, each with a proposed answer, for review.
- 2026-11-30: Answered all 12 concerns in `docs/spec.md`. The funnel now counts lost deals at the stage they were lost (`lost_at_stage` on deals), so it shows where deals drop out. Stage-change entries can be edited but not deleted, and the dashboard shows follow-ups due in the next 7 days.
