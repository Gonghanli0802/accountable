# Spec: Pipeline

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Board

- Eight columns in stage order, all the same width (280px), with a sideways scroll when they don't fit. The page itself doesn't scroll sideways: only the board does.
- Above the board, on the left: a strip of small white chips, one for each open stage, with a stage-color dot, a short name and the number of deals, joined by "›". On the right: the open pipeline's total value and its expected revenue.
- Each column is a white panel. Its heading shows the stage name as a pill in the stage's color, the number of deals and the usual probability ("1 · 20%"), and the column's value and expected revenue side by side. An "Add deal" button at the foot of the column opens the deal form with that stage.
- Cards sit inside the column on the soft surface (`#F6F9FA`, or `#1E272B` in dark mode). A card shows the deal's name, the organization, the value, the close date with a calendar icon, and the main contact with the probability (marked "set by hand" when it is). A late deal's card shows a "Late" badge and its close date in Raspberry. Clicking a card, or pressing Enter on it, opens the deal's page.
- Cards are dragged with the mouse, and with the keyboard (focus a card, Space to lift, arrows to move, Space to drop, Escape to cancel) through the drag-and-drop library's built-in support.
- When a card is dropped, the board and the column totals change at once, before the server replies. If the server refuses the move, the card goes back and an error message says so, and any moves queued behind it are dropped rather than sent.
- While a move is on its way, the board doesn't fetch its deals again when its tab comes back into focus (decision 23), which would put the card back until the move landed. Once the last move settles, the board fetches them again.

## Pipeline order

Each column keeps its own order through the deals' positions. A card dropped in a column takes that exact place, and the positions of the other cards in the column move to make room. A card dropped on a column's heading goes to the bottom of that column. A deal added in a column goes to the top of that column. A deal added from the Deals table, or one whose stage changes in the form, goes to the top of its new column. The order is kept in the database, so it's the same after a refresh and a restart.
