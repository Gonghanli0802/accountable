# Spec: Accountable

This spec describes Accountable as it stands today: what it's for, exactly how it behaves and how it looks. It is the authority on the product. Code that it doesn't describe shouldn't be there, and a change to the product updates this file on the change's branch, so that once the change is merged this file still describes the whole product. The look follows the brand skill (`.claude/skills/brand`).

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

## Decisions

The points below needed a decision, either because the behavior wasn't obvious or because two goals pulled in different directions. The rest of this spec follows them.

1. **What the sales funnel counts.** The funnel's main job is to show where deals drop out of the sales process, so it has to count the deals that reached each stage, lost ones included.
   *Decided:* a deal counts at every stage up to the furthest one it reached. An open or won deal reached its current stage. A lost deal reached the stage it was in when it was lost, which is recorded on the deal when it moves to Lost. A deal added straight into Lost has no such stage and isn't counted. Each bar shows the deals that reached the stage, and the share of the previous stage's deals that got this far, so the biggest drop is easy to see. The last bar is Won.
   A bar's length shows the number of deals, since conversion is about how many deals get through, with the value written beside each bar.

2. **Whether a deal's main contact must work at the deal's organization.**
   *Decided:* yes. In the deal form, the main contact list only shows contacts of the organization chosen, and the backend refuses a mismatch. If a contact later moves to another organization, their existing deals keep them as the main contact. The deal page shows the contact's organization, so the mismatch is easy to spot.

3. **Reopening a closed deal.** A Won or Lost deal can be dragged back to an open stage.
   *Decided:* the deal takes the new stage's usual probability, as with any move, and a stage-change entry is logged. Its close date stays as it is, and the deal shows as late if that date has passed, so the user knows to set a new one. The main contact stays a customer, because they may have other won deals.

4. **Stage changes in timelines.** A stage change logs an entry by itself. Where it appears, and whether it can be edited, needed deciding.
   *Decided:* they appear in the deal's timeline, in the main contact's timeline (since an activity on a deal shows in both), and in recent activity. They can be edited like other activities (description, date and time, follow-up date), but not deleted, and their type stays "Stage change". Editing one doesn't change the deal's stage, and the funnel doesn't depend on them. They go when their deal is deleted.

5. **Eight stages and five brand colors.** The brand gives five colors for things side by side (Sea Green, Marigold, Coral, Cerulean, Raspberry), and the pipeline has eight stages.
   *Decided:* the stages are in order, so they use a single ramp from light to dark rather than eight different colors. The six open stages go from a light Cerulean tint to full Cerulean, Won is Sea Green, and Lost is a muted grey-blue. Raspberry is kept for alerts (late deals and overdue follow-ups) so that it always means something needs attention. See "Stage colors" under Design.

6. **Brand fonts with no internet connection.** The brand fonts come from Google Fonts, but the app must work offline.
   *Decided:* the fonts are bundled with the app through the Fontsource npm packages (`@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono`). Nothing is loaded from Google at run time.

7. **How money is written.** The brand says "money is always shown with its currency", and "$" alone could be any dollar.
   *Decided:* money is written as `$48,000 USD` in figures, cards, tables and forms. Where space is short, money is written short with its currency: `$96k USD` on the pipeline's column totals and the funnel's bars. Chart axes put the currency in the axis title, "Revenue (USD)", and show `$40k` on the ticks, so the labels stay short. Short money has at most one decimal (`$2.4k`) and moves up a unit rather than writing `$1000k` (`$1M`, then `$1B`). Values are whole dollars.

8. **One documented command on a fresh computer.** Before `npm run dev` can work, the computer needs Node.js and uv, and `npm install` has to run once.
   *Decided:* `docs/STATUS.md` lists the two programs to install, and then two commands: `npm install` (once, which also runs `uv sync` through a `postinstall` script) and `npm run dev` (every time). From then on, starting the app is the one command. `npm run dev` opens the dashboard in the browser by itself.

9. **Clearing the data versus filling a new database.** The backend fills the database with sample data when the database is new. After `npm run clear`, the database is empty, and the next start must not fill it again.
   *Decided:* "new" means the database file doesn't exist yet. `npm run clear` keeps the file and its tables and deletes every row, so the next start leaves it empty. `npm run seed` deletes every row and loads the sample data again.

10. **Sample data that stays alive.** The sample data is there so every screen looks alive the first time Accountable starts. If the sample dates were fixed, follow-ups that are "due soon" today would all be overdue in a month, and the charts would drift out of their window. With 12 deals, the month-by-month charts will also be thin.
    *Decided:* every sample date is set relative to the day the data is loaded, so the data looks the same whenever `npm run seed` runs. Of the 12 deals, 6 are open (one per open stage, two of them late), 4 are won and 2 are lost. The 4 won deals are spread over the last six months so that the line chart has a shape. Months with no wins show as zero, not as gaps.

11. **Adding a deal straight into Won or Lost.** The Won and Lost columns have an add button like every other column.
    *Decided:* the same rules apply as for a drag. The close date starts at today, the probability is 100% or 0%, and a deal added to Won makes its main contact a customer.

12. **Which follow-ups count as "coming up".**
    *Decided:* the dashboard shows every follow-up that is not yet done and is overdue, due today, or due in the next 7 days. Later follow-ups appear in their timelines, but not on the dashboard.

13. **Where the light or dark choice is kept.** Everything else that's kept lives in the database, but the mode is a preference about this screen, not business data.
    *Decided:* it's kept in the browser's local storage, under `accountable-theme`, as `light` or `dark`. It needs no table, migration or API, and `npm run seed` and `npm run clear` leave it alone. The page reads it before it draws, so dark mode never flashes light while loading. Accountable doesn't follow the device's own dark mode setting: it's light until the user picks dark.

14. **What changes color in dark mode, and what doesn't.**
    *Decided:* surfaces, text, lines, the navigation rail's background, and the text versions of the brand colors change. The surfaces are a neutral charcoal, from the Graphite mockup ("Chosen mockup" under Design): page `#0F1416`, panels a step lighter, a near-black rail, light grey ink, and Sea Green, Marigold, Coral, Cerulean and Raspberry lightened for text. This replaced the brand's earlier dark surfaces (page `#04232E`, black panels), which the first build used and which didn't look right; the brand skill now names Graphite's. Colors that carry meaning stay the same in both modes, so they always mean the same thing: the eight stage colors (with the same text on their badges), Sea Green primary buttons, Raspberry danger buttons and alert fills, the Won and Lost bars, and the rail's items and its Sea Green current section.

15. **Depth in dark mode.** Dark surfaces show little of a shadow, so depth has to come mostly from color.
    *Decided:* each layer is a step lighter than the one under it: the rail (`#0A0E10`), the page (`#0F1416`), panels and dialogs (`#171E21`), cards inside panels (`#1E272B`), then floating panels (`#232D31`). Shadows stay, in black, as a small extra lift. An open dialog dims the page with black at 65%. Still no outlines, as the brand asks.

16. **White text on Raspberry.** White on Raspberry `#EF476F` is 3.6:1, under the 4.5:1 that small text needs, and the Delete button, the "Late" badge and the Overdue count all used it. Raspberry text on the Raspberry tint was 4.1:1.
    *Decided:* in both modes, those three use deep Raspberry `#D62C55` with white text (4.8:1), and Raspberry text on the tint is `#C8284E` (4.6:1). It's a small change to light mode, made on purpose, so that all text meets AA. Raspberry still means something needs attention.

## Requirements

### Terms

- **Today** is the date on the computer running Accountable, in its own time zone.
- **Open stages** are Intro Call, Follow-up Intro Call, Demo, Pilot Planning & Pricing, Pilot & Results and Procurement & Contracting. **Closed stages** are Won and Lost.
- **Expected revenue** of a deal is its value × its probability of close. Totals of expected revenue are rounded to the nearest dollar.
- **Open pipeline** is every deal in an open stage.
- A **late deal** is in an open stage, with a close date before today.
- An **overdue follow-up** is not done, with a follow-up date before today.

### Records

All four kinds of record have an id and the times they were created and last changed. Required fields are checked by the frontend form and again by the backend (which replies 422 with a message for each field, written for people). They're checked only when a record is added or edited. The form and the backend accept the same values, so the form never refuses what the backend would take, such as an email address with an accent (`josé@example.com`).

**Organization**

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Website | Optional. If entered, it must look like a web address; `https://` is added if it's left out. Shown as a link that opens in a new tab |
| Industry | Optional free text, up to 100 characters, such as "Cardiac rehab" |
| Notes | Optional, multi-line, up to 5,000 characters |

**Contact**

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Email | Required, must be a valid email address. Doesn't have to be unique |
| Phone | Optional free text, up to 50 characters |
| Job title | Optional, up to 100 characters |
| Organization | Required when added or edited. It can be empty after its organization is deleted, and it shows "No organization" |
| Status | Lead, Qualified or Customer. Starts as Lead |

**Deal**

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Organization | Required when added or edited. Can be empty after a delete ("No organization") |
| Main contact | Required when added or edited, and must belong to the organization chosen (decision 2). Can be empty after a delete ("No contact") |
| Stage | One of the eight stages. Starts as Intro Call, or as the column a deal is added in |
| Value | Required. Whole US dollars, 0 to 100,000,000 |
| Probability | Whole percent, 0 to 100. Starts as the stage's usual probability. Kept if set by hand, until the stage changes |
| Close date | Required. The expected close date while the deal is open, and the actual one once it's closed |
| Position | Its place within its pipeline column. Not shown in forms |
| Lost at stage | The stage a lost deal was in when it was lost, for the funnel. Set by the stage rules and shown on a lost deal's page ("Lost at Demo"). Not in forms |

**Activity**

| Field | Rules |
|---|---|
| Type | Required: Note, Call or Email. Stage changes are a fourth, system-only type (decision 4) |
| Description | Required, multi-line, up to 5,000 characters. For a stage change, the text is "Moved from {old stage} to {new stage}" |
| Date and time | Required, when it happened. Starts as now |
| Contact | The contact it relates to. Optional |
| Deal | The deal it relates to. Optional. Every activity has at least a contact or a deal |
| Follow-up date | Optional |
| Done | Whether the follow-up is done. Only meaningful with a follow-up date. Starts as not done |

### Stages

| Stage | Usual probability | Open or closed |
|---|---|---|
| Intro Call | 5% | Open |
| Follow-up Intro Call | 10% | Open |
| Demo | 20% | Open |
| Pilot Planning & Pricing | 40% | Open |
| Pilot & Results | 60% | Open |
| Procurement & Contracting | 85% | Open |
| Won | 100% | Closed |
| Lost | 0% | Closed |

The stages and their probabilities are fixed in code, in one place that both the backend and the frontend read, `shared/stages.json` (the backend also serves them at `GET /api/stages`).

### Changing a deal's stage

A deal's stage can change in three ways: by dragging its card on the pipeline, by choosing another stage in the deal form, or by adding the deal in a pipeline column. The same rules apply to all three, in the backend, in one transaction:

1. The probability becomes the new stage's usual probability. This replaces a probability set by hand.
2. A stage-change activity is logged on the deal, linked to the deal's main contact if it has one: "Moved from Demo to Pilot Planning & Pricing". Adding a deal doesn't log one, since nothing moved.
3. If the new stage is Won or Lost, the close date becomes today. In the deal form, the close date then shows today's date, and the user can still change it before saving. Choosing the deal's own stage again in the form puts back its probability and close date.
4. If the new stage is Won and the deal has a main contact, that contact's status becomes Customer.
5. If the new stage is Lost, the stage the deal was in just before is recorded on the deal as the stage it was lost at, for the funnel. If it was already Won, the furthest open stage, Procurement & Contracting, is recorded.
6. Moving from Won or Lost back to an open stage follows rules 1 and 2 only (decision 3), and clears the stage it was lost at.

A drag within the same column changes only the deal's position, and logs nothing. An edit with an empty stage, or one that isn't a stage, is refused (422, "Choose a stage"). A new deal with no stage starts at Intro Call.

### Pipeline order

Each column keeps its own order through the deals' positions. A card dropped in a column takes that exact place, and the positions of the other cards in the column move to make room. A card dropped on a column's heading goes to the bottom of that column. A deal added in a column goes to the top of that column. A deal added from the Deals table, or one whose stage changes in the form, goes to the top of its new column. The order is kept in the database, so it's the same after a refresh and a restart.

### Deleting

Deleting always asks first, in a dialog that names the record and says what will happen to the linked records, with how many there are. The backend works out the counts (`GET /api/{records}/{id}/delete-preview`). Lines with a count of zero are left out. The delete happens in one transaction, in code rather than through database cascades, so the rules are easy to read and test.

| Deleting | Also deletes | Keeps, unlinked |
|---|---|---|
| An organization | Its deals, and every activity on those deals | Its contacts, with no organization. Activities logged only on those contacts are kept too |
| A contact | Activities logged on the contact with no deal | Deals where they're the main contact, with no main contact. Activities on those deals stay on the deal, with the contact link removed |
| A deal | Every activity on the deal, stage changes included | — |
| An activity | — | — |

The dialog says, for example: "Delete Lakeside Cardiac Rehab? This also deletes 2 deals and 9 activities. 3 contacts will be kept, with no organization." The button reads "Delete organization", in Raspberry.

A record left unlinked shows "No organization" or "No contact" in grey italics wherever the link would be. When it's next edited, the form shows the empty field as required, and it can't be saved until one is chosen.

### Activities and follow-ups

- An activity can be logged from a contact's page or a deal's page, with the "Log activity" button above the timeline.
- An activity logged on a deal is linked to the deal and to the deal's main contact at that moment. If the deal's main contact changes later, existing activities keep the contact they were logged with.
- An activity logged on a contact is linked to the contact only.
- A **timeline** lists activities newest first, by date and time, then by when they were created. A deal's timeline shows the activities linked to the deal. A contact's timeline shows the activities linked to the contact, including those logged on their deals, with the deal's name as a link.
- Each activity in a timeline has edit and delete. Stage changes have edit only. Its follow-up, if it has one, shows its date and a checkbox to mark it done. A done follow-up can be marked not done again.
- Editing an activity can change its type, description, date and time, and follow-up date. It can't move the activity to a different contact or deal. A stage change's type can't be changed, and editing it never changes the deal's stage.

### Search, sort and filter

Each table has a search box that filters its rows as you type, matching any part of the text, ignoring upper and lower case, in the columns listed below. Clicking a column heading sorts by that column, clicking again reverses it, and an arrow shows which column and direction. The data is small, so searching and sorting happen in the browser.

| Table | Columns | Searched | Default sort |
|---|---|---|---|
| Organizations | Name, Industry, Website, Contacts (count), Open deals (count), Open pipeline (USD) | Name, industry, website | Name, A to Z |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name, organization, job title, email, phone | Name, A to Z |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date | Name, organization, main contact, stage | Close date, soonest first |

Sorting by Stage follows the pipeline order, not the alphabet. Contacts also have a status filter above the table: All, Lead, Qualified, Customer, each with its count. The filter and the search work together. A late deal's close date shows in Raspberry with a "Late" badge.

Clicking a row's name opens its page. Each row ends with edit and delete buttons (icons, with a tooltip and an accessible label).

### Record pages

- **Organization:** its details, its contacts (name, job title, status) and its deals (name, stage, value, close date), each a link. Buttons to edit and delete it, to add a contact (with the organization already chosen) and to add a deal.
- **Contact:** their details, their organization as a link, the deals where they're the main contact, and their timeline with "Log activity". Buttons to edit and delete.
- **Deal:** its details (organization and main contact as links, stage, value, probability, expected revenue, close date, with "Late" if it's late), and its timeline with "Log activity". Buttons to edit and delete.

Each page has its own address (`/organizations/12`, and so on), so a refresh stays on it. A record that doesn't exist, or an address that can't be an id (`/deals/abc`), shows "Not found" with a link back to its table. So does going Back to the page of a record that has just been deleted.

### Pipeline

- Eight columns in stage order, all the same width (280px), with a sideways scroll when they don't fit. The page itself doesn't scroll sideways: only the board does.
- Above the board, on the left: a strip of small white chips, one for each open stage, with a stage-color dot, a short name and the number of deals, joined by "›". On the right: the open pipeline's total value and its expected revenue.
- Each column is a white panel. Its heading shows the stage name as a pill in the stage's color, the number of deals and the usual probability ("1 · 20%"), and the column's value and expected revenue side by side. An "Add deal" button at the foot of the column opens the deal form with that stage.
- Cards sit inside the column on the soft surface (`#F6F9FA`, or `#1E272B` in dark mode). A card shows the deal's name, the organization, the value, the close date with a calendar icon, and the main contact with the probability (marked "set by hand" when it is). A late deal's card shows a "Late" badge and its close date in Raspberry. Clicking a card, or pressing Enter on it, opens the deal's page.
- Cards are dragged with the mouse, and with the keyboard (focus a card, Space to lift, arrows to move, Space to drop, Escape to cancel) through the drag-and-drop library's built-in support.
- When a card is dropped, the board and the column totals change at once, before the server replies. If the server refuses the move, the card goes back and an error message says so, and any moves queued behind it are dropped rather than sent.

### Dashboard

The landing page, at `/`. Everything on it comes from one request, `GET /api/dashboard`, and is fetched again each time the dashboard opens, so it reflects every change made elsewhere.

The dashboard is laid out in three rows: the four figures across the top; the sales funnel on the left with the two charts stacked on its right; then follow-ups on the left and recent activity on the right.

- **Four figures** at the top, in one white panel, divided into four by thin lines, each with a label, the figure in 32px JetBrains Mono with "USD" under it, and a note: revenue won this month, open pipeline value, expected revenue of the open pipeline, and overdue follow-ups (a count, in Raspberry when it's above zero). The first three show money in USD. Revenue won this month also shows the change from last month, and overdue follow-ups show the date of the oldest ("Oldest from 12 Nov") or "Nothing overdue".
- **Revenue won, month by month:** a line chart of the last six months, this month included, with months that had no wins at zero, and this month's figure written beside its point ("$54,000 USD").
- **Deals won and lost, month by month:** a bar chart of the same six months, with won and lost deals side by side, and the Y axis titled "Deals".
- **Sales funnel:** one bar for each of the six open stages and Won, stacked and centred so they form a funnel, showing the deals that reached that stage, lost deals included up to the stage they were lost at (decision 1). The bar's width follows the number of deals, from 40% of the panel for none to 100% for the most, so the labels always fit. Inside each bar: the stage name on the left, the count and total value on the right. Between two bars, a small chip says what share of the deals moved on and how many were lost at that stage ("↓ 92% moved on · 1 lost"). The chip with the biggest drop is in Raspberry and says "biggest drop". Hovering over a bar shows how many deals are still at that stage, how many moved on, and how many were lost there. The funnel counts every deal ever recorded, not just recent ones. Clicking it opens the Pipeline.
- **Follow-ups:** the follow-ups that aren't done and are overdue, due today or due in the next 7 days, in three columns (Overdue, Today, Coming up), each with its count (Overdue's in a Raspberry badge), soonest first. Each one is a small card on the soft surface that shows its date, description, and the contact or deal it's on, as a link, with a checkbox to mark it done. It leaves the list when it's checked.
- **Recent activity:** a timeline, with a round icon for each entry on a thin vertical line, Sea Green for stage changes. The 10 newest activities of every type, stage changes included, with when they happened ("2 hours ago", "Yesterday", then the date), and links to their contact or deal.

Each chart has a title and readable labels, and shows the exact figure when hovered. Each part of the dashboard has an empty state (see "Empty states").

### Empty states

After `npm run clear`, every screen still works and says what to do next, with a button to do it.

- Tables: "No organizations yet" and an "Add organization" button. When a search finds nothing: "No matches for 'xyz'".
- Pipeline: each column shows "No deals" and its add button. The figures show `$0 USD`.
- Dashboard: the figures show `$0 USD` or 0, charts show their axes with zero values and a short note ("No deals won in the last six months"), and the lists say "No follow-ups due" and "No activity yet".
- Record pages: "No contacts yet", "No deals yet", "No activity yet".

### Errors and messages

- A successful add, edit, delete, move or "mark done" shows a short message at the bottom right that goes after four seconds, such as "Deal added".
- A form shows each problem below its field, in Raspberry, and keeps what was typed.
- If the backend can't be reached or replies with an error, a message says "Couldn't save. Check that Accountable is running and try again.", and nothing pretends to have saved. A page whose data can't be fetched says "Couldn't load".
- Logging an activity on a deal or contact that was deleted elsewhere says to refresh the page.
- No errors or warnings in the browser's console during normal use.

### Light and dark mode

- Accountable opens in light mode until the user chooses dark, and then opens in whichever mode was chosen last (decision 13).
- The toggle sits at the foot of the navigation rail, so it's on every page, "Not found" pages included. In light mode it shows a Lucide moon icon with the label "Dark", and in dark mode a sun icon with the label "Light". Its tooltip and accessible label say what it does: "Switch to dark mode" or "Switch to light mode".
- Clicking the toggle, or pressing Enter or Space on it, switches the whole app at once: every section, dialogs, menus, tooltips, short messages, charts, forms, and the browser's own controls such as date pickers and scrollbars. Nothing reloads, nothing typed is lost, and no message is shown, since nothing was saved to the database.
- The choice is still there after a refresh, a restart of Accountable or a restart of the computer. Another tab already open picks it up at its next refresh. If the browser won't store it, the toggle still works until the page is closed, with no error.
- Light mode looks exactly as it did before dark mode was added, apart from the toggle and the Raspberry contrast fix (decision 16).

### Sample data

Loaded when the database file is first created, and by `npm run seed`. Every date is set relative to the day it's loaded (decision 10). The organizations are community clinical exercise programs, and the people and names are made up.

- **6 organizations**, of several kinds, recorded as their industry: cardiac rehab, pulmonary rehab, cancer survivorship exercise, falls prevention, a community wellness center, and one combined cardiac and pulmonary program. Most have a website and notes. One has no deals.
- **15 contacts**, from 1 to 4 per organization, with realistic job titles (program director, exercise physiologist, clinical manager, operations lead): 6 leads, 4 qualified, 5 customers.
- **12 deals**, worth from $10,000 USD to $150,000 USD: one in each of the six open stages (two of them late, with close dates 1 and 3 weeks ago, and the rest expected over the next 1 to 4 months), 4 won (closed 0 to 5 months ago, in different months), and 2 lost, one at Follow-up Intro Call and one at Pilot & Results, so the funnel shows drops at different steps. One open deal has a probability set by hand. The main contacts of won deals are customers.
- **30 activities**, a mix of notes, calls and emails, plus stage-change entries for deals that moved through several stages. Four have follow-ups that are overdue, three are due in the next week, and two follow-ups are already done.

### Commands

As in `docs/TECH_STACK.md`: `npm run dev`, `npm test`, `npm run seed`, `npm run clear`, with `npm install` once beforehand (decision 8). `seed` and `clear` work whether or not the app is running, and the app shows the new data after a refresh.

## Design

### Chosen mockup

The look follows **mockup 4**, `docs/mockups/4-combined.html`, with its screenshots beside it (`4-combined-dashboard.png`, `4-combined-pipeline.png` and `4-combined-pipeline-full.png`). It was chosen on 3 Dec 2026 from three mockups and combines two of them:

- **From mockup 2:** the dark navigation rail on the left, the funnel-shaped sales funnel, the two charts stacked beside it, the follow-ups in three columns (Overdue, Today, Coming up), recent activity as a timeline, and the whole pipeline board.
- **From mockup 3:** the four figures at the top of the dashboard, in one white panel, in place of mockup 2's dark panel. They're clearer and easier to read.
- **Why:** navigation belongs on the left rather than across the top, and mockup 2's funnel, follow-ups, activity and pipeline were the clearest of the three.

**Dark mode follows mockup 3, Graphite**, `docs/changes/dark-mode/mockups/3-graphite.css`, with its screenshots beside it (`3-graphite-dashboard.png` and `3-graphite-pipeline.png`). It was chosen by the user on 7 Dec 2026, after the first build's dark mode (the brand's teal page and black panels) didn't look right. Each of the three mockups was a set of dark token values loaded into the running app, so the screenshots show the real screens:

- **1 Layered:** the brand's teal page, with panels a little lighter than the page.
- **2 Brand-strict:** the brand's teal page and black panels, a black rail, and dimmed stage colors.
- **3 Graphite (chosen):** a neutral charcoal page, dark grey panels a step lighter, a near-black rail, and the stage colors unchanged.

Its colors are under "Colors" below (decisions 14 and 15). Screenshots of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`.

Where the mockup and this spec differ, the spec wins. The mockup's search box in the page header is left out, because search is per table. The mockup's sample data is for show, and the real sample data follows "Sample data" above.

### Architecture

```
Browser ── React app (Vite, port 5173) ──/api──► FastAPI (port 8000) ──► SQLite file
```

- **Frontend** in `frontend/`: React, TypeScript and Vite. Vite's dev server passes `/api` requests to the backend, so the browser talks to one address.
- **Backend** in `backend/`: FastAPI, with the data access in SQLAlchemy Core (table definitions and query builders, no raw SQL), and Pydantic models for the requests and replies. Business rules (stage changes, deletes, the dashboard figures) live in plain Python functions that the routes call, so pytest can test them without HTTP.
- **Database:** one SQLite file at `backend/data/accountable.db`, which git ignores. The path can be changed with the `ACCOUNTABLE_DB_PATH` environment variable, which the tests use to get a database of their own. Foreign keys are turned on. Transactions run one at a time, behind a lock, so two moves at once can't undo each other.
- **Code areas:** the CRM lives in its own `crm` folder in both the backend and the frontend, beside shared code, ready for later areas of the Business OS.
- **Local only:** the API refuses Host headers other than `localhost` and `127.0.0.1`, so a web page can't reach it through DNS rebinding.

### Libraries

Popular, well-supported libraries, as the tech stack asks:

| Need | Library |
|---|---|
| Pages and addresses | React Router |
| Fetching data and keeping it fresh, with instant updates on drag | TanStack Query |
| Tables (sorting, searching) | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Forms and checks | React Hook Form with Zod |
| Dialogs, menus, tooltips, selects | Radix UI primitives |
| Short messages | Sonner |
| Icons | Lucide |
| Dates | date-fns |
| Fonts | Fontsource |
| Running backend and frontend together | concurrently |
| Backend server | Uvicorn |

### API

JSON, under `/api`. Dates are `YYYY-MM-DD`, and dates with times are ISO 8601. Lists come back whole (the data is small), with linked names included so the tables need no extra requests.

| Method and path | Purpose |
|---|---|
| `GET /api/stages` | The stages, in order, with their probabilities and whether they're open |
| `GET /api/dashboard` | Everything on the dashboard |
| `GET, POST /api/organizations` | List (with counts and open pipeline), add |
| `GET, PATCH, DELETE /api/organizations/{id}` | One organization with its contacts and deals; edit; delete |
| `GET /api/organizations/{id}/delete-preview` | Counts for the delete dialog |
| `GET, POST /api/contacts` | List, add |
| `GET, PATCH, DELETE /api/contacts/{id}` | One contact with their organization and deals; edit; delete |
| `GET /api/contacts/{id}/delete-preview` | Counts for the delete dialog |
| `GET, POST /api/deals` | List, add (a stage can be given) |
| `GET, PATCH, DELETE /api/deals/{id}` | One deal; edit (a stage change follows the stage rules); delete |
| `GET /api/deals/{id}/delete-preview` | Counts for the delete dialog |
| `POST /api/deals/{id}/move` | Body `{stage, index}`: move to a column, at a place in it |
| `GET /api/activities?contact_id=&deal_id=` | A timeline |
| `POST /api/activities` | Log an activity |
| `PATCH, DELETE /api/activities/{id}` | Edit (including done); delete. Delete, and changing the type, are refused for stage changes (409) |

Every reply has a Pydantic model. Replies use 404 for a record that doesn't exist (including an id too big to store), 422 for a failed check, always as `{"errors": {"field": "message"}}`, and 409 when a request breaks a rule, such as deleting a stage change. A linked id in a request that can't exist gives 422 with "Choose an organization", "Choose a deal" and so on.

### Database tables

- `organizations`: id, name, website, industry, notes, created_at, updated_at
- `contacts`: id, organization_id (nullable), name, email, phone, job_title, status, created_at, updated_at
- `deals`: id, organization_id (nullable), contact_id (nullable), name, stage, value, probability, close_date, position, lost_at_stage (nullable, set only while the deal is Lost), created_at, updated_at
- `activities`: id, contact_id (nullable), deal_id (nullable), type (`note`, `call`, `email`, `stage_change`), description, occurred_at, follow_up_date (nullable), done, from_stage and to_stage (stage changes only), created_at, updated_at

Indexes on every foreign key and on `(stage, position)`. The tables are created and changed through migrations (Alembic), which the backend runs when it starts, so a later change to a table keeps the data already in it.

### Layout

Designed for a laptop or desktop screen, 1280px wide and up, and still usable at 1024px.

- **Navigation rail** on the left, 84px wide, the full height of the window, in Midnight: an "A" mark at the top (a 40px Sea Green rounded square with a Midnight letter), then the five sections, each a Lucide icon with a short label under it: Dashboard, Orgs, Contacts, Deals, Pipeline. Labels and icons are Sea Mist. The current section is a Sea Green rounded block with Midnight text and icon. Each item has the full section name as its accessible label and tooltip. At the foot of the rail, the light and dark toggle ("Light and dark mode" above), styled like a section item but never highlighted as the current one. In dark mode the rail's background is near-black `#0A0E10`, the darkest surface; its items, labels, icons and current section look the same in both modes.
- **Main area** on the page background (`#F0F4F5`, or `#0F1416` in dark mode), with 28px padding. Each page starts with its title (28px, semibold), a line under it in secondary text, and its main action button on the right ("Add deal"). The dashboard's title is "Good morning" (or afternoon, or evening), with today's date under it. Record pages show a link back to their table above the title ("← Deals").
- **Panels and cards** are white, with 14px rounded corners and no outline. Depth comes from a very soft shadow (`0 1px 2px rgba(7, 59, 76, 0.06)`), never from a border on one edge. Table rows are separated by a light line inside the panel (`#E6ECEE`). In dark mode, panels and dialogs are `#171E21`, cards inside them `#1E272B`, the shadow is black (`0 1px 2px rgba(0, 0, 0, 0.4)`), and rows are separated by `#263236` (decision 15).
- **Dialogs** open in the middle, 520px wide, over a dimmed page (in dark mode, dimmed with black at 65%). Forms and delete confirmations use dialogs, so a page never loses its place. Escape or Cancel closes them.

### Typography

| Use | Font | Size and weight |
|---|---|---|
| Page titles | Instrument Sans | 28px, 600 |
| Section and panel titles | Instrument Sans | 18px, 600 |
| Body, labels, table text | Instrument Sans | 14px, 400 (labels 500) |
| Small text, captions | Instrument Sans | 12px, 500 |
| Money, counts, percentages, dates in tables and figures | JetBrains Mono | as the text around it; dashboard figures 32px, 600 |
| The empty-dashboard welcome line | Instrument Serif | 22px, italic |

Numbers use tabular figures, so columns of numbers line up. Money is right-aligned in tables.

### Colors

Every color is a token in `frontend/src/styles/tokens.css`, with a light value and a dark value. Dark mode only changes the tokens' values; the rest of the app, charts included, takes its colors from the tokens and writes none of its own. Where this spec says white for a panel, card, chip or dialog, dark mode uses the panel color `#171E21`.

| Role | Light mode | Dark mode | Notes |
|---|---|---|---|
| Text | Midnight `#073B4C` | Light grey `#DCE3E5` (13.0:1 on panels, 14.3:1 on the page) | |
| Secondary text | `#5B7680` (4.8:1 on white) | `#98A6AB` (6.7:1 on panels, 7.4:1 on the page, 5.6:1 on floating panels) | |
| Page background | `#F0F4F5` | Charcoal `#0F1416` | |
| Panels, cards, dialogs | White | `#171E21` | |
| Soft surface | `#F6F9FA` | `#1E272B` | Cards inside panels |
| Floating panels | White, with a soft shadow | `#232D31`, with a black shadow | Select menus and chart tooltips, which open over panels and dialogs |
| Short messages | As today: white, a light grey outline, near-black text | The floating panel color, a `#263236` outline, the light grey text | |
| Lines | `#E6ECEE` | `#263236` | Table rows, chart grid lines |
| Primary button | Sea Green `#06D6A0`, Midnight text | The same | "Add deal", "Save" |
| Secondary button | White with a `#CDD8DB` outline, Midnight text | The panel color with a `#3A474C` outline, the light grey text | "Cancel", "Edit" |
| Danger button | Deep Raspberry `#D62C55`, white text (4.8:1), 600 weight | The same | Delete in dialogs (decision 16) |
| Links, focus rings, information | Cerulean `#118AB2` | Light Cerulean `#4CB5DA` (7.2:1 on panels, 7.9:1 on the page) | Focus ring 2px |
| Late deals, overdue follow-ups, errors | Raspberry, darkened to `#D62C55` for small text | Raspberry, lightened to `#F4708F` for small text (6.1:1 on panels, 6.7:1 on the page) | Badges filled with Raspberry ("Late", the Overdue count) use deep Raspberry `#D62C55` with white text in both modes (decision 16) |
| Navigation rail | Midnight `#073B4C`, Sea Mist `#CDD8DB` text | Near-black `#0A0E10`, Sea Mist text (13.3:1) | The current section in Sea Green with Midnight text |
| Sea Green for text | Dark `#037A5B` (5.3:1 on white) | Light `#5FE5BF` (10.8:1 on panels) | Positive change |
| Marigold for text | Dark `#8F6200` (5.4:1 on white) | Light `#FFD27A` (11.9:1 on panels) | |
| Coral for text | Dark `#B4532F` (5.0:1 on white) | Light `#F9A68C` (8.7:1 on panels) | |
| Muted | `#9DB0B6` | The same | Checkbox outlines, the Lost stage, arrows |
| Raspberry tint | `#FDE7EC` with `#C8284E` text (4.6:1) | `#3B1A22` with `#F4708F` text (5.6:1) | The form error box and the "biggest drop" chip (decision 16) |
| Tooltips and the chosen status filter | Midnight with white text | Sea Mist with black text (14.4:1) | |
| Shadows | Panels `0 1px 2px rgba(7, 59, 76, 0.06)` | Panels `0 1px 2px rgba(0, 0, 0, 0.4)`, dialogs `0 12px 40px rgba(0, 0, 0, 0.6)` | Decision 15 |

Sea Green and Marigold are never used for text on light backgrounds; their darker versions are, as the brand asks. On dark backgrounds, their lighter versions are. Gradients are left out, apart from a soft fill under the line chart's line.

**Contact status badges**, as small rounded labels: Lead in Marigold tint (`#FFF3D6`) with dark Marigold text, Qualified in Cerulean tint (`#DDF0F7`) with Cerulean-dark text (`#0B6383`), Customer in Sea Green tint (`#D9F8EE`) with dark Sea Green text. In dark mode the tints are dark and the text light: Lead `#352C15` with light Marigold text (9.7:1), Qualified `#132F3A` with `#7CC8E4` (7.5:1), Customer `#10332A` with light Sea Green text (8.8:1).

**Stage colors** (decision 5) appear as the stage pill in each column heading, as dots in the stage strip above the board, on the stage badge in tables, and in the funnel:

| Stage | Color |
|---|---|
| Intro Call | `#BFE3EF` |
| Follow-up Intro Call | `#93CFE3` |
| Demo | `#67BAD6` |
| Pilot Planning & Pricing | `#49ACCD` |
| Pilot & Results | `#1A7EA0` |
| Procurement & Contracting | Deep Cerulean `#0E7192` |
| Won | Sea Green `#06D6A0` |
| Lost | `#9DB0B6` |

Stage badges with a light background use Midnight text, and the darker ones white text. The stage colors and their text are the same in both modes (decision 14). On a dark panel, even the darkest, Procurement & Contracting, stands out at 3.1:1, above the 3:1 a shape needs.

### Charts

- **Revenue won:** a line in dark Sea Green (`#037A5B`, 2.5px), with points marked, over a soft Sea Green fill fading to white. The Y axis is titled "Revenue (USD)".
- **Deals won and lost:** pairs of bars, Won in Sea Green and Lost in `#9DB0B6`, with a legend.
- **Funnel:** centred bars in the stage colors, widest at the top, with the stage name, deal count and value in USD inside each bar, and the "moved on" chips between them, as in mockup 4.
- In dark mode, the revenue line is light Sea Green (`#5FE5BF`), its fill fades to the panel color, and its points have a ring in the panel color. Bars and the funnel keep their colors (decision 14).
- Grid lines use the lines color (`#E6ECEE`, dark `#263236`), axis text is 12px secondary text, and tooltips are floating panels with the exact figure in USD. Animations are short (300ms) and turned off when the computer asks for reduced motion.

### Tone

Plain business English, in sentence case: "Add deal", "Log activity", "Mark done", "No organization". Short labels, no jargon, and no exclamation marks. Dates are shown as "12 Dec 2026", and in recent activity as "2 hours ago" for the last day.

### Accessibility

Every control can be reached and used with the keyboard, with a visible Cerulean focus ring (light Cerulean in dark mode). Icon buttons have labels for screen readers. Text meets WCAG AA contrast (4.5:1, or 3:1 for large text) in both modes. Late and overdue are shown with a word ("Late", "Overdue"), not just with color.

## Testing

As in `docs/TECH_STACK.md`, `npm test` runs all of it, each test run with a database of its own.

- **Backend (pytest):** each stage-change rule (including the stage a deal is lost at, and clearing it on reopening), the funnel's counts and shares for a known set of deals, each delete rule with its counts, required-field checks, the main-contact-in-organization check, pipeline positions after moves, the dashboard figures for a known set of data, seed and clear (including that a cleared database stays empty after a restart), and stage changes refusing deletes.
- **Frontend (Vitest):** money and date formatting, late and overdue logic, the funnel and month-by-month calculations, form checks, the delete dialog's wording, reading and saving the light or dark choice (light when nothing or something unknown is stored, and when the browser won't store it), and the contrast of every text color on its backgrounds in both modes.
- **End to end (Playwright with Google Chrome):** every section and action in this spec that a browser can check, including a drag on the pipeline that survives a refresh, each delete rule, marking a follow-up done from the dashboard and from a timeline, the light and dark toggle switching the mode and the mode surviving a reload, and every screen with no console errors, both with the sample data and after clearing it, and in dark mode.
