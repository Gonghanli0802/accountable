# Spec: Accountable

This spec describes Accountable as it stands today: what it's for, exactly how it behaves and how it looks. It is the authority on the product. Code that it doesn't describe shouldn't be there, and a change to the product updates it on the change's branch, so that once the change is merged it still describes the whole product. The look follows the brand skill (`.claude/skills/brand`).

The spec is in two parts. This file is the summary of the whole product: what it's for, who uses it, its constraints, what's not in it yet, the terms every area uses, and an index. The detail lives in one file per product area in `docs/specs/`, listed in the index below. Read this file first, then only the area files you need.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for a small team, shared on the web: a private Salesforce that does the everyday CRM essentials really well, and feels sharp, modern and professional. Everyone signs in and works on the same organizations, contacts and deals, and each record shows who added it.

It has five sections: the **Dashboard** (how sales are going at a glance), **Organizations** (the companies we do business with), **Contacts** (the people we deal with, leads and customers included), **Deals** (the potential sales) and the **Pipeline** (the deals as cards on a board, one column per stage). From any contact or deal, people log activities (notes, calls and emails) with follow-up dates, and the follow-ups show on the dashboard until they're done. A search on every page finds any organization, contact or deal, and a menu under your initials holds the theme (light, dark or system) and signing out. It works on a phone, a tablet or a computer, with a layout for each and everything available on all three. On a computer the sections are on a rail down the left, with the search and your initials in the page's header. On a phone and a tablet they're all on a bar across the top, where a phone keeps the sections behind a menu button.

The sample data reflects our real business: we sell B2B SaaS to community clinical exercise programs, with deals worth about $10,000 to $150,000.

### Users

- A small sales team sharing one Accountable on the web, every day, on their computers, iPhones and iPads. Each person signs in with their own email and password, and everyone can do everything. People are added in Supabase's dashboard, not in Accountable.
- Whoever works on Accountable runs it on their own computer with `npm run dev`, signed in as one of a few made-up teammates, with no internet connection and no access to the team's data.
- Supabase holds the team's data and accounts, and Render runs the app. No other systems are involved.

### Constraints

- The technology in `docs/TECH_STACK.md`.
- The team uses it in a browser at its onrender.com address, which needs an internet connection. It runs on Render's free plan, against Postgres and Auth on Supabase.
- `npm run dev` runs it on one computer with one documented command that works on Mac, Linux and Windows. It needs no internet connection and never touches Supabase, even with the Supabase settings in `.env`.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the local data to the sample data, and another empties the local database completely. Neither can touch the team's data on Supabase.
- Light mode by default, with dark mode and the device's own setting as the other choices.
- Three layouts, for phones, tablets and computers, picked by the width of the window, from 375px up ([decision 24](specs/screen-sizes.md#decision-24-which-layout-a-window-gets)). They have to work in Safari on iPhones and iPads, and in Chrome.

### Not in Accountable yet

Roles and permissions (everyone can do everything); a sign-up page, a password reset, or signing in with Google or a magic link; a screen to manage the team's people; a history of every change (each record keeps only who added it and who changed it last); pages that update live while someone else changes the data; moving data from a local database to Supabase; an app from the App Store, a home screen icon, working offline or notifications; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Terms

- **Local mode** is how Accountable runs with `npm run dev`, `npm run seed`, `npm run clear` and in every test: the SQLite file on the computer, the made-up teammates, and no internet. **Supabase mode** is how it runs with `npm start` and on Render: Postgres and Auth on Supabase, with real people signing in. The command decides the mode, never what's in `.env` ([decision 17](specs/platform.md#decision-17-local-mode-and-supabase-mode)).
- A **person** is someone who can sign in. Their **shown name** is the display name set for them in Supabase's dashboard, or the part of their email before the @ when they have none. Records nobody added, such as the sample data, show "Sample data" in its place.
- **Today** is the date in the team's time zone, `America/Toronto`, set in `render.yaml`, so everyone sees the same today. Without that setting, as with `npm run dev`, `npm start` and the tests, it's the date on the computer running Accountable. Times ("now") follow the same zone ([decision 18](specs/platform.md#decision-18-one-time-zone-for-the-team)).
- **This month** is the calendar month that today is in.
- **Open stages** are Intro Call, Follow-up Intro Call, Demo, Pilot Planning & Pricing, Pilot & Results and Procurement & Contracting. **Closed stages** are Won and Lost.
- **Expected revenue** of a deal is its value × its probability of close. Totals of expected revenue are rounded to the nearest dollar.
- **Open pipeline** is every deal in an open stage.
- A **late deal** is in an open stage, with a close date before today.
- An **overdue follow-up** is not done, with a follow-up date before today.
- The **phone**, **tablet** and **computer layouts** are for windows under 744px wide, from 744px to 1279px, and from 1280px up. The spec describes the computer layout unless it says otherwise.

## Index

| Area file | What it covers |
|---|---|
| [`docs/specs/common.md`](specs/common.md) | What every section shares: the rules for all records and their checks, who added and changed them, searching and sorting tables, tables on small screens, record pages and "Not found", dialogs, deleting, empty states, several people at once, errors and messages |
| [`docs/specs/sign-in.md`](specs/sign-in.md) | Signing in and out, the menu under your initials, people's names and initials, what shows who added a record, local mode's made-up teammates, the sign-in API routes and the `people` table |
| [`docs/specs/search.md`](specs/search.md) | The search on every page: what it finds, where it sits in each layout, how the results show, the keyboard, and its API route |
| [`docs/specs/organizations.md`](specs/organizations.md) | Organization fields, the Organizations table, the organization page, what deleting one does, its API routes and database table |
| [`docs/specs/contacts.md`](specs/contacts.md) | Contact fields and status, the Contacts table and its status filter, the contact page, what deleting one does, its API routes and database table |
| [`docs/specs/deals.md`](specs/deals.md) | Deal fields, the eight stages and their probabilities, the rules for changing a deal's stage, the Deals table, the deal page, what deleting one does, its API routes and database table |
| [`docs/specs/activities.md`](specs/activities.md) | Activity fields, logging activities, timelines and follow-ups, deleting, the API routes and database table |
| [`docs/specs/pipeline.md`](specs/pipeline.md) | The Pipeline board: its columns, cards, drag and drop, moving a deal by touch, one stage at a time on a phone, and the order of the deals in each column |
| [`docs/specs/dashboard.md`](specs/dashboard.md) | The dashboard: the four figures, the two charts, the sales funnel, follow-ups, recent activity, and how the charts look |
| [`docs/specs/screen-sizes.md`](specs/screen-sizes.md) | The phone, tablet and computer layouts: which one a window gets, what each page does in it, the navigation on phones and tablets, and how touch works |
| [`docs/specs/light-and-dark-mode.md`](specs/light-and-dark-mode.md) | The theme choice in the menu (light, dark or system), and how the choice is kept |
| [`docs/specs/design.md`](specs/design.md) | The look: the chosen mockups, layout (the page header with its search and initials, the sign-in screen, and phones and tablets, included), typography, colors (contact status and stage colors included), tone and accessibility |
| [`docs/specs/sample-data.md`](specs/sample-data.md) | The sample data, and when it's loaded or cleared, locally and on Supabase |
| [`docs/specs/platform.md`](specs/platform.md) | Local mode and Supabase mode, the team's time zone, architecture, settings, libraries, API conventions and error codes, the database, commands, running on Render, and testing |

## Decisions

The points below needed a decision, either because the behavior wasn't obvious or because two goals pulled in different directions. The rest of this spec follows them. Each one is written in the area file it belongs to, under its number:

| Decision | Area file |
|---|---|
| [1. What the sales funnel counts](specs/dashboard.md#decision-1-what-the-sales-funnel-counts) | `docs/specs/dashboard.md` |
| [2. Whether a deal's main contact must work at the deal's organization](specs/deals.md#decision-2-whether-a-deals-main-contact-must-work-at-the-deals-organization) | `docs/specs/deals.md` |
| [3. Reopening a closed deal](specs/deals.md#decision-3-reopening-a-closed-deal) | `docs/specs/deals.md` |
| [4. Stage changes in timelines](specs/activities.md#decision-4-stage-changes-in-timelines) | `docs/specs/activities.md` |
| [5. Eight stages and five brand colors](specs/design.md#decision-5-eight-stages-and-five-brand-colors) | `docs/specs/design.md` |
| [6. Brand fonts with no internet connection](specs/design.md#decision-6-brand-fonts-with-no-internet-connection) | `docs/specs/design.md` |
| [7. How money is written](specs/design.md#decision-7-how-money-is-written) | `docs/specs/design.md` |
| [8. One documented command on a fresh computer](specs/platform.md#decision-8-one-documented-command-on-a-fresh-computer) | `docs/specs/platform.md` |
| [9. Clearing the data versus filling a new database](specs/sample-data.md#decision-9-clearing-the-data-versus-filling-a-new-database) | `docs/specs/sample-data.md` |
| [10. Sample data that stays alive](specs/sample-data.md#decision-10-sample-data-that-stays-alive) | `docs/specs/sample-data.md` |
| [11. Adding a deal straight into Won or Lost](specs/deals.md#decision-11-adding-a-deal-straight-into-won-or-lost) | `docs/specs/deals.md` |
| [12. Which follow-ups count as "coming up"](specs/dashboard.md#decision-12-which-follow-ups-count-as-coming-up) | `docs/specs/dashboard.md` |
| [13. Where the theme choice is kept, and the default](specs/light-and-dark-mode.md#decision-13-where-the-theme-choice-is-kept-and-the-default) | `docs/specs/light-and-dark-mode.md` |
| [14. What changes color in dark mode, and what doesn't](specs/design.md#decision-14-what-changes-color-in-dark-mode-and-what-doesnt) | `docs/specs/design.md` |
| [15. Depth in dark mode](specs/design.md#decision-15-depth-in-dark-mode) | `docs/specs/design.md` |
| [16. White text on Raspberry](specs/design.md#decision-16-white-text-on-raspberry) | `docs/specs/design.md` |
| [17. Local mode and Supabase mode](specs/platform.md#decision-17-local-mode-and-supabase-mode) | `docs/specs/platform.md` |
| [18. One time zone for the team](specs/platform.md#decision-18-one-time-zone-for-the-team) | `docs/specs/platform.md` |
| [19. Checking the sign-in token](specs/sign-in.md#decision-19-checking-the-sign-in-token) | `docs/specs/sign-in.md` |
| [20. Where people's names come from](specs/sign-in.md#decision-20-where-peoples-names-come-from) | `docs/specs/sign-in.md` |
| [21. Where "who added it" shows](specs/sign-in.md#decision-21-where-who-added-it-shows) | `docs/specs/sign-in.md` |
| [22. What the search finds](specs/search.md#decision-22-what-the-search-finds) | `docs/specs/search.md` |
| [23. Several people changing the same data](specs/common.md#decision-23-several-people-changing-the-same-data) | `docs/specs/common.md` |
| [24. Which layout a window gets](specs/screen-sizes.md#decision-24-which-layout-a-window-gets) | `docs/specs/screen-sizes.md` |
| [25. Tables that don't fit](specs/common.md#decision-25-tables-that-dont-fit) | `docs/specs/common.md` |
| [26. Moving a deal by touch](specs/pipeline.md#decision-26-moving-a-deal-by-touch) | `docs/specs/pipeline.md` |
| [27. What hovering shows, by touch](specs/screen-sizes.md#decision-27-what-hovering-shows-by-touch) | `docs/specs/screen-sizes.md` |
