# Spec: Activities and follow-ups

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Decisions

### Decision 4: Stage changes in timelines

A stage change logs an entry by itself. Where it appears, and whether it can be edited, needed deciding.

*Decided:* they appear in the deal's timeline, in the main contact's timeline (since an activity on a deal shows in both), and in recent activity. They can be edited like other activities (description, date and time, follow-up date), but not deleted, and their type stays "Stage change". Editing one doesn't change the deal's stage, and the funnel doesn't depend on them. They go when their deal is deleted.

## Fields

| Field | Rules |
|---|---|
| Type | Required: Note, Call or Email. Stage changes are a fourth, system-only type (decision 4) |
| Description | Required, multi-line, up to 5,000 characters. For a stage change, the text is "Moved from {old stage} to {new stage}" |
| Date and time | Required, when it happened. Starts as now |
| Contact | The contact it relates to. Optional |
| Deal | The deal it relates to. Optional. Every activity has at least a contact or a deal |
| Follow-up date | Optional |
| Done | Whether the follow-up is done. Only meaningful with a follow-up date. Starts as not done |

## Logging, timelines and follow-ups

- An activity can be logged from a contact's page or a deal's page, with the "Log activity" button above the timeline.
- An activity logged on a deal is linked to the deal and to the deal's main contact at that moment. If the deal's main contact changes later, existing activities keep the contact they were logged with.
- An activity logged on a contact is linked to the contact only.
- A **timeline** lists activities newest first, by date and time, then by when they were created. A deal's timeline shows the activities linked to the deal. A contact's timeline shows the activities linked to the contact, including those logged on their deals, with the deal's name as a link.
- Each activity in a timeline shows who added it, beside its date and time (see ["Who added what"](sign-in.md#who-added-what)). It has edit and delete. Stage changes have edit only. Its follow-up, if it has one, shows its date and a checkbox to mark it done. A done follow-up can be marked not done again.
- Editing an activity can change its type, description, date and time, and follow-up date. It can't move the activity to a different contact or deal. A stage change's type can't be changed, and editing it never changes the deal's stage.

## Deleting

| Deleting | Also deletes | Keeps, unlinked |
|---|---|---|
| An activity | — | — |

## API

| Method and path | Purpose |
|---|---|
| `GET /api/activities?contact_id=&deal_id=` | A timeline, with who added each activity |
| `POST /api/activities` | Log an activity |
| `PATCH, DELETE /api/activities/{id}` | Edit (including done); delete. Delete, and changing the type, are refused for stage changes (409) |

## Database table

- `activities`: id, contact_id (nullable), deal_id (nullable), type (`note`, `call`, `email`, `stage_change`), description, occurred_at, follow_up_date (nullable), done, from_stage and to_stage (stage changes only), created_at, updated_at, created_by and updated_by (nullable, linked to `people`)
