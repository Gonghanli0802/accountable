# Spec: Pipeline

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Decisions

### Decision 26: Moving a deal by touch

With a mouse, a deal changes stage by dragging its card. A finger also has to scroll the board, and a phone shows one stage at a time, so a card would be dragged past stages that are out of sight.

*Decided:* in the phone and tablet layouts, each card has a Move button that lists the stages. A quick swipe always scrolls, and pressing and holding a card picks it up to drag, on any touch screen. The Move button puts the deal at the top of its new stage, as changing the stage in the deal form does. A deal's place within its stage is changed by dragging. The computer layout has no Move button.

## Board

This is the board in the computer and tablet layouts. A phone shows one stage at a time (see "On a phone").

- The line under the page's title says how to move around: "Drag cards between stages, or up and down to reorder" on a computer, "Press and hold a card to drag it" on a tablet, and "Swipe between stages" on a phone.
- Eight columns in stage order, all the same width (280px), with a sideways scroll when they don't fit. The page itself doesn't scroll sideways: only the board does.
- Above the board, on the left: a strip of small white chips, one for each open stage, with a stage-color dot, a short name and the number of deals, joined by "›". On the right: the open pipeline's total value and its expected revenue, on a line of their own when they don't fit beside it.
- Each column is a white panel. Its heading shows the stage name as a pill in the stage's color, the number of deals and the usual probability ("1 · 20%"), and the column's value and expected revenue side by side. An "Add deal" button at the foot of the column opens the deal form with that stage.
- Cards sit inside the column on the soft surface (`#F6F9FA`, or `#1E272B` in dark mode). A card shows the deal's name, the organization, the value, the close date with a calendar icon, and the main contact with the probability (marked "set by hand" when it is). A late deal's card shows a "Late" badge and its close date in Raspberry. Clicking a card, or pressing Enter on it, opens the deal's page.
- Cards are dragged with the mouse, and with the keyboard (focus a card, Space to lift, arrows to move, Space to drop, Escape to cancel) through the drag-and-drop library's built-in support. By touch, see "Moving a deal by touch".
- When a card is dropped, or moved with its Move button, the board and the column totals change at once, before the server replies. If the server refuses the move, the card goes back and an error message says so, and any moves queued behind it are dropped rather than sent.
- While a move is on its way, the board doesn't fetch its deals again when its tab comes back into focus (decision 23), which would put the card back until the move landed. Once the last move settles, the board fetches them again.

## Moving a deal by touch

- **The Move button** is on every card in the phone and tablet layouts, with the accessible label "Move Multi-site expansion". It opens a list headed "Move Multi-site expansion", with "Pick a stage. It goes to the top." under it and the eight stages in order, each with its stage color and full name. The deal's own stage says "Here now" and can't be picked. Picking another moves the deal to the top of that stage at once, with no question first, under the same rules as any stage change (["Changing a deal's stage"](deals.md#changing-a-deals-stage)). The short message says where it went: "Moved to Demo". Escape, or a tap outside the list, closes it and moves nothing. After a Move, the keyboard's focus goes to the next card in the stage the deal left, or to that stage's "Add deal" button when there's none, so it never jumps to the top of the page.
- **Press and hold:** holding a finger still on a card for a quarter of a second picks it up, on any touch screen, whatever the layout. It then follows the finger, the board scrolls when it's held near an edge, and it drops where the finger lifts, as with a mouse. Holding a card never selects its text or opens the browser's own menu.
- **A swipe** that starts on a card scrolls the board or the page and never picks the card up. **A tap** on a card opens the deal's page.

## On a phone

- The board shows one stage at a time, as wide as the window. Swiping sideways goes to the next stage or the one before, and always stops on a stage, never between two. The stage's heading, totals, cards and "Add deal" are the same as a column's on a computer. Swiping from far down a long stage to a short one goes up to its cards.
- The strip above it shows all eight stages at once, four to a row, Won and Lost included, each with its dot, short name and number of deals, and marks the one on screen. Tapping a stage goes to it, so every stage can be reached without swiping, with the keyboard and with a screen reader too. The open pipeline's total value and expected revenue are under the strip, in full.
- The Pipeline opens at Intro Call. Going back to it from a deal's page returns to the stage you left, and so does turning the phone on its side and back. A refresh starts at Intro Call again.
- After a deal is moved with its Move button, the stage on screen stays, so several deals can be moved one after another.

## Pipeline order

Each column keeps its own order through the deals' positions. A card dropped in a column takes that exact place, and the positions of the other cards in the column move to make room. A card dropped on a column's heading goes to the bottom of that column. A deal added in a column goes to the top of that column. A deal added from the Deals table, or one whose stage changes in the form or with its Move button, goes to the top of its new column. The order is kept in the database, so it's the same after a refresh and a restart.
