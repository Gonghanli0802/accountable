# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change, in each of these places:
   - the review's findings, Important ones and nits;
   - what the person corrected: in the conversation, and in the branch's history, where a stage done again shows as a commit going back (a "Design" commit after "Build");
   - what the checks and hooks caught, including tests that failed once and then passed, which `docs/STATUS.md` records;
   - what a subagent's report says it left undone, and what only a one-off run found (another browser, a script, `ui-check`).
2. Look for each mistake earlier, in `docs/STATUS.md`, `docs/STATUS_ARCHIVE.md` and `git log` on main (the other change folders are out of date). Start from the last round's "Seen once" list (search both files for "Improved the harness"), and count each of its items again. It has happened twice if the same kind of mistake shows up twice, in this change or across changes, even when the details differ. For each one, fix the cause and not only what it broke this time (two checks at once first clashed over their coverage files, then slowed each other until a test failed):
   - If a tool can catch it, add it to the checks. If a check was there and missed it, widen that check: have it look at everything apart from named exceptions, rather than at a list. See it fail on the code as it is before fixing what it finds.
   - Otherwise add the correction to AGENTS.md or docs/REVIEW.md, as an instruction with a one-line why, or suggest a change to docs/STANDARDS.md for the person to make.
   - If a rule already covers it and the review or a check caught it both times, the harness worked: say so in step 4 instead of adding a rule. More rules make each one easier to miss.
   - Suggest, don't make, anything that loosens a check (a threshold, a timeout, an exception): AGENTS.md needs the person's agreement for that.

   A mistake seen once isn't a rule yet: list it in step 4, so the next round can count it.
3. Remove anything out of date in AGENTS.md, docs/REVIEW.md, docs/STANDARDS.md, docs/TECH_STACK.md, the skills in `.claude/skills/`, the subagents in `.claude/agents/`, `docs/spec.md` and the area files in `docs/specs/`, and the entries in `docs/STATUS.md` that later work replaced, its "Still open" list included (search it for "not fixed", "not checked", "still open" and "out of date"). Move any script or settings that a later change would need out of the change's folder: nobody reads it once the change is finished.
4. If the round changed any code or check, run `npm run check`. Then write the round in `docs/STATUS.md`: what was added or removed and why, the mistakes seen once, what was suggested to the person, and any change to the app that they haven't seen.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
