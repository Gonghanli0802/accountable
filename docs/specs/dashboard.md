# Spec: Dashboard

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Decisions

### Decision 1: What the sales funnel counts

The funnel's main job is to show where deals drop out of the sales process, so it has to count the deals that reached each stage, lost ones included.

*Decided:* a deal counts at every stage up to the furthest one it reached. An open or won deal reached its current stage. A lost deal reached the stage it was in when it was lost, which is recorded on the deal when it moves to Lost. A deal added straight into Lost has no such stage and isn't counted. Each bar shows the deals that reached the stage, and the share of the previous stage's deals that got this far, so the biggest drop is easy to see. The last bar is Won.

A bar's length shows the number of deals, since conversion is about how many deals get through, with the value written beside each bar.

### Decision 12: Which follow-ups count as "coming up"

*Decided:* the dashboard shows every follow-up that is not yet done and is overdue, due today, or due in the next 7 days. Later follow-ups appear in their timelines, but not on the dashboard.

## Dashboard

The landing page, at `/`. Everything on it comes from one request, `GET /api/dashboard`, and is fetched again each time the dashboard opens, so it reflects every change made elsewhere, teammates' included. Today, this month and the six months follow the team's time zone (see "Terms" in [`docs/spec.md`](../spec.md#terms)).

On a computer, the dashboard is laid out in three rows: the four figures across the top; the sales funnel on the left with the two charts stacked on its right; then follow-ups on the left and recent activity on the right.

- **Four figures** at the top, in one white panel, divided into four by thin lines, each with a label, the figure in 32px JetBrains Mono with "USD" under it, and a note: revenue won this month, open pipeline value, expected revenue of the open pipeline, and overdue follow-ups (a count, in Raspberry when it's above zero). The first three show money in USD. Revenue won this month also shows the change from last month, and overdue follow-ups show the date of the oldest ("Oldest from 12 Nov") or "Nothing overdue".
- **Revenue won, month by month:** a line chart of the last six months, this month included, with months that had no wins at zero, and this month's figure written beside its point ("$54,000 USD").
- **Deals won and lost, month by month:** a bar chart of the same six months, with won and lost deals side by side, and the Y axis titled "Deals".
- **Sales funnel:** one bar for each of the six open stages and Won, stacked and centred so they form a funnel, showing the deals that reached that stage, lost deals included up to the stage they were lost at (decision 1). The bar's width follows the number of deals, from 40% of the panel for none to 100% for the most, so the labels always fit. Inside each bar: the stage name on the left, the count and total value on the right. Between two bars, a small chip says what share of the deals moved on and how many were lost at that stage ("↓ 92% moved on · 1 lost"). The chip with the biggest drop is in Raspberry and says "biggest drop". Hovering over a bar shows how many deals are still at that stage, how many moved on, and how many were lost there. The funnel counts every deal ever recorded, not just recent ones. Clicking it opens the Pipeline. By touch, tapping a bar shows those details with an "Open the pipeline" link ([decision 27](screen-sizes.md#decision-27-what-hovering-shows-by-touch)).
- **Follow-ups:** the follow-ups that aren't done and are overdue, due today or due in the next 7 days, in three columns (Overdue, Today, Coming up), each with its count (Overdue's in a Raspberry badge), soonest first. Each one is a small card on the soft surface that shows its date, description, and the contact or deal it's on, as a link, with a checkbox to mark it done. It leaves the list when it's checked.
- **Recent activity:** a timeline, with a round icon for each entry on a thin vertical line, Sea Green for stage changes. The 10 newest activities of every type, stage changes included, with when they happened ("2 hours ago", "Yesterday", then the date), who added them ("Sample data" for the sample data), and links to their contact or deal.

Each chart has a title and readable labels, and shows the exact figure when hovered or tapped. Each part of the dashboard has an empty state (see ["Empty states"](common.md#empty-states)).

## On phones and tablets

Every part of the dashboard is there in every layout, with the same figures, the same wording and the same order. How it looks is under ["On phones and tablets"](design.md#on-phones-and-tablets) in `design.md`.

- **On a phone** everything is in one column: the four figures, one to a line; the sales funnel; revenue won; deals won and lost; follow-ups, with Overdue, Today and Coming up one under another; then recent activity.
- **On a tablet** the four figures are across the top, and the sales funnel is on the left with the two charts stacked on its right, as on a computer. Under them come the follow-ups, in their three columns, then recent activity, each the full width. In a window 1100px wide or more, those two sit side by side, as on a computer.
- **The four figures** are never broken across lines, however large. One that's too long for its place is drawn smaller.
- **The funnel's bars**, in both layouts, hold the stage's name with its count and value on a line under it. Their width runs from 65% of the panel for no deals to 100% for the most, so that every label fits on a phone. The "moved on" chips between them are the same.
- **The charts** keep all six months, with labels that don't overlap.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/dashboard` | Everything on the dashboard |

## Charts

- **Revenue won:** a line in dark Sea Green (`#037A5B`, 2.5px), with points marked, over a soft Sea Green fill fading to white. The Y axis is titled "Revenue (USD)".
- **Deals won and lost:** pairs of bars, Won in Sea Green and Lost in `#9DB0B6`, with a legend.
- **Funnel:** centred bars in the stage colors, widest at the top, with the stage name, deal count and value in USD inside each bar, and the "moved on" chips between them, as in mockup 4.
- In dark mode, the revenue line is light Sea Green (`#5FE5BF`), its fill fades to the panel color, and its points have a ring in the panel color. Bars and the funnel keep their colors ([decision 14](design.md#decision-14-what-changes-color-in-dark-mode-and-what-doesnt)).
- Grid lines use the lines color (`#E6ECEE`, dark `#263236`), axis text is 12px secondary text, and tooltips are floating panels with the exact figure in USD. Animations are short (300ms) and turned off when the computer asks for reduced motion.
