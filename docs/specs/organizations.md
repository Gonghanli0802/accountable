# Spec: Organizations

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Fields

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Website | Optional, up to 500 characters, counting the `https://` that's added if it's left out. If entered, it must look like a web address. Shown as a link that opens in a new tab |
| Industry | Optional free text, up to 100 characters, such as "Cardiac rehab" |
| Notes | Optional, multi-line, up to 5,000 characters |

## Table

| Table | Columns | Searched | Default sort |
|---|---|---|---|
| Organizations | Name, Industry, Website, Contacts (count), Open deals (count), Open pipeline (USD) | Name, industry, website | Name, A to Z |

## Record page

- **Organization:** its details, who added it and who last changed it, its contacts (name, job title, status) and its deals (name, stage, value, close date), each a link. Buttons to edit and delete it, to add a contact (with the organization already chosen) and to add a deal.

## Deleting

| Deleting | Also deletes | Keeps, unlinked |
|---|---|---|
| An organization | Its deals, and every activity on those deals | Its contacts, with no organization. Activities logged only on those contacts are kept too |

## API

| Method and path | Purpose |
|---|---|
| `GET, POST /api/organizations` | List (with counts and open pipeline), add |
| `GET, PATCH, DELETE /api/organizations/{id}` | One organization with its contacts and deals, and who added it and who last changed it; edit; delete |
| `GET /api/organizations/{id}/delete-preview` | Counts for the delete dialog |

## Database table

- `organizations`: id, name, website, industry, notes, created_at, updated_at, created_by and updated_by (nullable, linked to `people`)
