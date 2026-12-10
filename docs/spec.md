# Spec: Accountable

This spec describes Accountable as it stands today: what it's for, exactly how it behaves and how it looks. It is the authority on the product. Code that it doesn't describe shouldn't be there, and a change to the product updates it on the change's branch, so that once the change is merged it still describes the whole product. The look follows the brand skill (`.claude/skills/brand`).

The spec is in two parts. This file is the summary of the whole product: what it's for, who uses it, its constraints, what's not in it yet, the terms every area uses, and an index. The detail lives in one file per product area in `docs/specs/`, listed in the index below. Read this file first, then only the area files you need.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well, and feels sharp, modern and professional.

It has five sections: the **Dashboard** (how sales are going at a glance), **Organizations** (the companies we do business with), **Contacts** (the people we deal with, leads and customers included), **Deals** (the potential sales) and the **Pipeline** (the deals as cards on a board, one column per stage). From any contact or deal, the user logs activities (notes, calls and emails) with follow-up dates, and the follow-ups show on the dashboard until they're done.

The sample data reflects our real business: we sell B2B SaaS to community clinical exercise programs, with deals worth about $10,000 to $150,000.

### Users

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later.
- No other systems are involved.

### Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, and another empties the database completely, to start with no data and enter real records.
- Light mode by default, with a dark mode the user can switch to, designed for a laptop or desktop screen.

### Not in Accountable yet

Sign-in, user accounts or several users sharing the same data, and a record of who did what; making it available beyond the computer it runs on; following the device's own dark mode setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Terms

- **Today** is the date on the computer running Accountable, in its own time zone.
- **Open stages** are Intro Call, Follow-up Intro Call, Demo, Pilot Planning & Pricing, Pilot & Results and Procurement & Contracting. **Closed stages** are Won and Lost.
- **Expected revenue** of a deal is its value × its probability of close. Totals of expected revenue are rounded to the nearest dollar.
- **Open pipeline** is every deal in an open stage.
- A **late deal** is in an open stage, with a close date before today.
- An **overdue follow-up** is not done, with a follow-up date before today.

## Index

| Area file | What it covers |
|---|---|
| [`docs/specs/common.md`](specs/common.md) | What every section shares: the rules for all records and their checks, searching and sorting tables, record pages and "Not found", deleting, empty states, errors and messages |
| [`docs/specs/organizations.md`](specs/organizations.md) | Organization fields, the Organizations table, the organization page, what deleting one does, its API routes and database table |
| [`docs/specs/contacts.md`](specs/contacts.md) | Contact fields and status, the Contacts table and its status filter, the contact page, what deleting one does, its API routes and database table |
| [`docs/specs/deals.md`](specs/deals.md) | Deal fields, the eight stages and their probabilities, the rules for changing a deal's stage, the Deals table, the deal page, what deleting one does, its API routes and database table |
| [`docs/specs/activities.md`](specs/activities.md) | Activity fields, logging activities, timelines and follow-ups, deleting, the API routes and database table |
| [`docs/specs/pipeline.md`](specs/pipeline.md) | The Pipeline board: its columns, cards, drag and drop, and the order of the deals in each column |
| [`docs/specs/dashboard.md`](specs/dashboard.md) | The dashboard: the four figures, the two charts, the sales funnel, follow-ups, recent activity, and how the charts look |
| [`docs/specs/light-and-dark-mode.md`](specs/light-and-dark-mode.md) | The light and dark toggle, and how the choice is kept |
| [`docs/specs/design.md`](specs/design.md) | The look: the chosen mockups, layout, typography, colors (contact status and stage colors included), tone and accessibility |
| [`docs/specs/sample-data.md`](specs/sample-data.md) | The sample data, and when it's loaded or cleared |
| [`docs/specs/platform.md`](specs/platform.md) | Architecture, libraries, API conventions and error codes, the database, commands and testing |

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
| [13. Where the light or dark choice is kept](specs/light-and-dark-mode.md#decision-13-where-the-light-or-dark-choice-is-kept) | `docs/specs/light-and-dark-mode.md` |
| [14. What changes color in dark mode, and what doesn't](specs/design.md#decision-14-what-changes-color-in-dark-mode-and-what-doesnt) | `docs/specs/design.md` |
| [15. Depth in dark mode](specs/design.md#decision-15-depth-in-dark-mode) | `docs/specs/design.md` |
| [16. White text on Raspberry](specs/design.md#decision-16-white-text-on-raspberry) | `docs/specs/design.md` |
