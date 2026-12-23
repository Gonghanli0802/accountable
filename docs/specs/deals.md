# Spec: Deals

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Decisions

### Decision 2: Whether a deal's main contact must work at the deal's organization

*Decided:* yes. In the deal form, the main contact list only shows contacts of the organization chosen, and the backend refuses a mismatch. If a contact later moves to another organization, their existing deals keep them as the main contact. The deal page shows the contact's organization, so the mismatch is easy to spot.

### Decision 3: Reopening a closed deal

A Won or Lost deal can be dragged back to an open stage.

*Decided:* the deal takes the new stage's usual probability, as with any move, and a stage-change entry is logged. Its close date stays as it is, and the deal shows as late if that date has passed, so the user knows to set a new one. The main contact stays a customer, because they may have other won deals.

### Decision 11: Adding a deal straight into Won or Lost

The Won and Lost columns have an add button like every other column.

*Decided:* the same rules apply as for a drag. The close date starts at today, the probability is 100% or 0%, and a deal added to Won makes its main contact a customer.

## Fields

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

## Stages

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

## Changing a deal's stage

A deal's stage can change in four ways: by dragging its card on the pipeline, with its card's Move button in the phone and tablet layouts ([decision 26](pipeline.md#decision-26-moving-a-deal-by-touch)), by choosing another stage in the deal form, or by adding the deal in a pipeline column. The same rules apply to all four, in the backend, in one transaction:

1. The probability becomes the new stage's usual probability. This replaces a probability set by hand.
2. A stage-change activity is logged on the deal, linked to the deal's main contact if it has one: "Moved from Demo to Pilot Planning & Pricing". Adding a deal doesn't log one, since nothing moved.
3. If the new stage is Won or Lost, the close date becomes today. In the deal form, the close date then shows today's date, and the user can still change it before saving. Choosing the deal's own stage again in the form puts back its probability and close date.
4. If the new stage is Won and the deal has a main contact, that contact's status becomes Customer.
5. If the new stage is Lost, the stage the deal was in just before is recorded on the deal as the stage it was lost at, for the funnel. If it was already Won, the furthest open stage, Procurement & Contracting, is recorded.
6. Moving from Won or Lost back to an open stage follows rules 1 and 2 only (decision 3), and clears the stage it was lost at.

A drag within the same column changes only the deal's position, and logs nothing. An edit with an empty stage, or one that isn't a stage, is refused (422, "Choose a stage"). A new deal with no stage starts at Intro Call.

## Table

| Table | Columns | Searched | Default sort |
|---|---|---|---|
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date | Name, organization, main contact, stage | Close date, soonest first |

Sorting by Stage follows the pipeline order, not the alphabet. A late deal's close date shows in Raspberry with a "Late" badge.

## Record page

- **Deal:** its details (organization and main contact as links, stage, value, probability, expected revenue, close date, with "Late" if it's late), who added it and who last changed it, and its timeline with "Log activity". Buttons to edit and delete.

## Deleting

| Deleting | Also deletes | Keeps, unlinked |
|---|---|---|
| A deal | Every activity on the deal, stage changes included | — |

## API

| Method and path | Purpose |
|---|---|
| `GET /api/stages` | The stages, in order, with their probabilities and whether they're open |
| `GET, POST /api/deals` | List, add (a stage can be given) |
| `GET, PATCH, DELETE /api/deals/{id}` | One deal, with who added it and who last changed it; edit (a stage change follows the stage rules); delete |
| `GET /api/deals/{id}/delete-preview` | Counts for the delete dialog |
| `POST /api/deals/{id}/move` | Body `{stage, index}`: move to a column, at a place in it. Dragging and the Move button both use it |

## Database table

- `deals`: id, organization_id (nullable), contact_id (nullable), name, stage, value, probability, close_date, position, lost_at_stage (nullable, set only while the deal is Lost), created_at, updated_at, created_by and updated_by (nullable, linked to `people`)
