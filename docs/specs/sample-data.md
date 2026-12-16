# Spec: Sample data

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Decisions

### Decision 9: Clearing the data versus filling a new database

The backend fills the database with sample data when the database is new. After `npm run clear`, the database is empty, and the next start must not fill it again.

Supabase's database also needs its first data, and nobody should be able to wipe the team's data from a laptop.

*Decided:* "new" means Accountable has never started against the database: it has none of Accountable's tables, Alembic's `alembic_version` included, as with a local file that doesn't exist yet or Supabase's empty database. `npm run clear` keeps the file and its tables and deletes every row, so the next start leaves it empty. A start looks at the tables, brings them up to date and loads the sample data in one transaction, under the lock every change takes: of two servers starting at once on a new database, the second waits and finds the first one's tables, so the sample data is loaded once, and a start that stops part way leaves the database as it was, still new. `npm run seed` deletes every row and loads the sample data again. Both only ever change the local file, even with the Supabase settings in `.env` ([decision 17](platform.md#decision-17-local-mode-and-supabase-mode)). Supabase's database gets the sample data once, the first time Accountable starts against it, and never again: sample records the team deletes stay deleted. There's no command to reset or empty the team's data.

### Decision 10: Sample data that stays alive

The sample data is there so every screen looks alive the first time Accountable starts. If the sample dates were fixed, follow-ups that are "due soon" today would all be overdue in a month, and the charts would drift out of their window. With 12 deals, the month-by-month charts will also be thin.

*Decided:* every sample date is set relative to the day the data is loaded, so the data looks the same whenever `npm run seed` runs. Of the 12 deals, 6 are open (one per open stage, two of them late), 4 are won and 2 are lost. The 4 won deals are spread over the last six months so that the line chart has a shape. Months with no wins show as zero, not as gaps.

## Sample data

Loaded into the local file when it's first created and by `npm run seed`, and into Supabase's database once, the first time Accountable starts against it (decision 9). Every date is set relative to the day it's loaded (decision 10), so on Supabase the sample records age like real ones from that first day. The organizations are community clinical exercise programs, and the people and names are made up.

Nobody added the sample records, so they show "Sample data" where a record shows who added it (see ["Who added what"](sign-in.md#who-added-what)). The made-up teammates who sign in in local mode aren't part of the sample data (see ["Local mode's made-up teammates"](sign-in.md#local-modes-made-up-teammates)).

- **6 organizations**, of several kinds, recorded as their industry: cardiac rehab, pulmonary rehab, cancer survivorship exercise, falls prevention, a community wellness center, and one combined cardiac and pulmonary program. Most have a website and notes. One has no deals.
- **15 contacts**, from 1 to 4 per organization, with realistic job titles (program director, exercise physiologist, clinical manager, operations lead): 6 leads, 4 qualified, 5 customers.
- **12 deals**, worth from $10,000 USD to $150,000 USD: one in each of the six open stages (two of them late, with close dates 1 and 3 weeks ago, and the rest expected over the next 1 to 4 months), 4 won (closed 0 to 5 months ago, in different months), and 2 lost, one at Follow-up Intro Call and one at Pilot & Results, so the funnel shows drops at different steps. One open deal has a probability set by hand. The main contacts of won deals are customers.
- **30 activities**, a mix of notes, calls and emails, plus stage-change entries for deals that moved through several stages. Four have follow-ups that are overdue, three are due in the next week, and two follow-ups are already done.
