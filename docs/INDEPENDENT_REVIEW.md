# Independent review of `multi-user` against `main`

**Hold the merge for 14 Important findings.** Reviewed `4ad26ec...6fa99fa` under [the review policy](REVIEW.md). The branch had 9 commits, 220 changed files and no uncommitted changes. Style was excluded.

`npm run check` passed in an isolated copy with 287 pytest, 558 Vitest and 100 Playwright tests. Additional checks used simulated accounts, intercepted browser requests, the installed libraries and temporary SQLite databases. I did not run against live Supabase, Postgres or Render.

## Important

1. **A delayed 401 can replay a write as the next person.** [Security] `frontend/src/lib/api.ts:61–66` calls `session?.renew()` on whichever session is current when the response arrives. I delayed a 401 for Nina's PATCH until switching the simulated session to Sam. The client retried the same body with Sam's renewed token. In a separate local-mode check, a late 401 signed the new user out. Bind requests to the originating sign-in and check it again before renewal, retry and sign-out.

2. **The menu can identify the wrong author in both tabs.** [Security] `frontend/src/auth/session.tsx:189–192` accepts a direct transition between signed-in users. `Gate.tsx:21–26` clears the cache only on sign-out, and `me.ts:14–25` keeps one `['me']` entry indefinitely. With two overlapping sign-ins in Chrome, both menus showed Nina Hart while an organization save used Sam's token. Reset the previous user's queries and open forms on an account switch and wait for the new profile before allowing edits.

3. **A setup mistake can publish a privileged Supabase key.** [Security] `backend/accountable/config.py:49–62` accepts any nonempty key. If the settings request succeeds with a server key pasted into `SUPABASE_PUBLISHABLE_KEY`, `app.py:64–67` and `frontend.py:28–37` include it in the signed-out HTML. I confirmed this with a dummy value and a stubbed settings response. [Supabase secret keys bypass row level security](https://supabase.com/docs/guides/getting-started/api-keys). Reject keys outside the documented `sb_publishable_` format before constructing the page.

4. **Search terms enter the server logs.** [Security] `frontend/src/crm/search/useSearch.ts:21` puts names in the query string. Both `render.yaml:10` and `package.json:14` enable Uvicorn's default access logging, which includes that string. Anyone reading those logs can see searches for individual contacts and deals without signing in to Accountable. Redact query strings or disable those access logs for the two Supabase launches.

5. **First startup can load the sample data twice or skip it permanently.** [Bugs] `backend/accountable/app.py:75–78` checks for tables before migrating and takes the data lock only when loading. Pausing one startup after the check and completing a second on the SQLite stand-in produced 24 deals and duplicate positions in all eight columns. Interrupting startup after migration left zero deals after restart. Hold one database lock across the check, migration and load, and commit them atomically on Postgres. Test both sequences alongside the intentional empty-database case.

6. **A failed background refresh discards unsaved edits.** [Bugs] `frontend/src/main.tsx:30` now refreshes on focus. The error branches in `frontend/src/crm/pages/Organization.tsx:26–32`, `Contact.tsx:23–29` and `Deal.tsx:33–35` unmount the form and header. After a 503 on refocus, my organization notes draft disappeared. A successful refresh reopened the original notes. Search and sign-out also disappeared during the error. Keep the form and header mounted for transient failures and show the error alongside cached data. Handle 401 and 404 separately.

7. **A temporary Auth outage ends a recoverable session.** [Bugs] `frontend/src/auth/session.tsx:125–131` ignores the error from `getSession()` and converts every refresh error to `null`. When I simulated a retryable 503 during renewal, the app sent an unauthenticated request. Its 401 triggered `sessionEnded()` and local sign-out at lines 224–227, which discards open forms. Preserve the session on retryable refresh failures and report a connection problem.

8. **Signing-key failures can reject a valid session.** [Matches the spec and plan] `backend/accountable/auth/tokens.py:90–108` uses PyJWT's default cooldown. The test double at `backend/tests/test_auth.py:51` sets `cooldown_duration=0`. With the production client and a stubbed key endpoint, a new key within 30 seconds of a fetch got no second lookup and raised `NotSignedIn`. An empty key set also produced 401, and invalid JSON raised an unhandled decode error. Test the real cache policy, allow a bounded refresh on rotation and return 503 when the key service supplies unusable data.

9. **Accepted values can exceed Postgres column limits.** [Bugs] `backend/accountable/auth/tokens.py:34–40` accepted a 201-character display name. Every authenticated request saves it into `VARCHAR(200)` via `auth/routes.py:30–31` and `auth/people.py:21`, blocking even `/api/me`. Separately, `crm/schemas.py:114–123` accepted a 500-character website through the API and expanded it to 508 characters for a 500-character column. [Postgres rejects overlong values](https://www.postgresql.org/docs/current/datatype-character.html). Allow full display names in storage and validate the normalized URL length in both form and API.

10. **Enter can open a result from the previous search.** [Bugs] `frontend/src/crm/search/HeaderSearch.tsx:156–163,201–204` treats old results as selectable during the typing delay and while `useSearch.ts:27` supplies `keepPreviousData`. In Chrome, after replacing “alpha” with “beta” and delaying the second response, Enter opened the first “alpha” organization. Only announce and activate results when the settled term matches the input and the query has returned its own data.

11. **A focus refresh can undo a pending pipeline move on screen.** [Matches the spec and plan] `frontend/src/crm/queries.ts:240–247` cancels fetches already running. A later focus event can still start another one under `frontend/src/main.tsx:30`. With the move response held, the board's cached stage changed from Demo to Won, back to Demo on focus, then to Won on completion. Defer board refreshes until all pending moves settle, as intended by risk 10 in the plan.

12. **Deleting a contact drops attribution on surviving activities.** [Matches the spec and plan] `backend/accountable/crm/deletes.py:105–114` removes the contact from both activities and deals but stamps only the deals. After Sam deleted the contact on Nina's deal note, the note's `contact_id` and `changed_by` were both null. The [attribution rule](specs/sign-in.md#who-added-what) includes indirect changes. Set the activity's `updated_by` and `updated_at` in the same update.

13. **The browser's daylight-saving rules can change Toronto times.** [Matches the spec and plan] `frontend/src/lib/clock.ts:43–51` reconstructs Toronto clock fields as a browser-local date. `frontend/src/lib/dates.ts:30–31,45–47` interprets stored times locally too. At `2026-03-29T06:30Z`, the frontend functions returned an activity default of 03:30 with the local zone set to Berlin and 02:30 with Toronto. The same stored call also displayed differently. Format wall-clock fields without local conversion and calculate elapsed time in the team zone.

14. **Two implementation decisions still contradict the plan.** [Matches the spec and plan] `docs/changes/multi-user/plan.md:53,109` says the SQLite pragma is the only SQL string and Playwright saves the session in `e2e/.data/`. Migration `0003_row_level_security.py:33,39` uses explicit DDL and `playwright.config.ts:12` uses the system temp directory. Both decisions are recorded in `docs/STATUS.md:145,166`. Reconcile the plan and database guidance with those decisions as required by `AGENTS.md:20`. Keep the token outside the repo and retain row level security.

## Nits

1. **Keyboard selection can leave the visible results.** [Matches the spec and plan] `frontend/src/crm/search/HeaderSearch.tsx:196–199` changes the active option without scrolling it into view. At 1240×720 with 15 results, Arrow Up selected the last deal below the panel's bottom edge. Scroll the active option into view while keeping focus in the box.
2. **Clicking outside the menu loses keyboard focus.** [Matches the spec and plan] `frontend/src/auth/UserMenu.tsx:63–75` handles opening focus only. Clicking the page heading left focus on `body` in Chrome. Restore focus to the initials button when dismissing onto an unfocusable surface and check it in `e2e/menu.spec.ts:56`.
3. **The API returns attribution in additional responses.** [Described by the spec] `backend/accountable/crm/schemas.py:460,476,533–536` includes both author names in the deals list and dashboard follow-ups. [The API description](specs/sign-in.md#api) lists individual records, timelines and recent activity. Document those extra response fields or omit them where unused.
4. **The migration test can pass after a table is reopened.** [Follows STANDARDS.md] `backend/tests/test_migrations.py:200–203` looks for an earlier `ENABLE ROW LEVEL SECURITY` statement anywhere in the migration history. A later migration that disables it or adds a permissive policy would still pass. Check the final state implied by the migrations, including the spec's requirement for no policies.

## Review passes

| Pass | Important | Nits |
|---|---:|---:|
| Bugs | 5 | 0 |
| Security | 4 | 0 |
| Matches the spec and plan | 5 | 2 |
| Follows STANDARDS.md | 0 | 1 |
| Described by the spec | 0 | 1 |
