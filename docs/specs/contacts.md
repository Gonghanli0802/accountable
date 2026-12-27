# Spec: Contacts

Part of the spec. [`docs/spec.md`](../spec.md) has the summary of the whole product, the terms every area uses, and the index of the area files.

## Fields

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Email | Required, must be a valid email address. Doesn't have to be unique |
| Phone | Optional free text, up to 50 characters |
| Job title | Optional, up to 100 characters |
| Organization | Required when added or edited. It can be empty after its organization is deleted, and it shows "No organization" |
| Status | Lead, Qualified or Customer. Starts as Lead |

## Table

| Table | Columns | Searched | Default sort |
|---|---|---|---|
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name, organization, job title, email, phone | Name, A to Z |

Contacts also have a status filter above the table: All, Lead, Qualified, Customer, each with its count. The filter and the search work together.

## Record page

- **Contact:** their details, who added it and who last changed it, their organization as a link, the deals where they're the main contact, and their timeline with "Log activity". Buttons to edit and delete. An email too long for one line goes on after its "@", rather than breaking inside a word.

## Deleting

| Deleting | Also deletes | Keeps, unlinked |
|---|---|---|
| A contact | Activities logged on the contact with no deal | Deals where they're the main contact, with no main contact. Activities on those deals stay on the deal, with the contact link removed |

## API

| Method and path | Purpose |
|---|---|
| `GET, POST /api/contacts` | List, add |
| `GET, PATCH, DELETE /api/contacts/{id}` | One contact with their organization and deals, and who added it and who last changed it; edit; delete |
| `GET /api/contacts/{id}/delete-preview` | Counts for the delete dialog |

## Database table

- `contacts`: id, organization_id (nullable), name, email, phone, job_title, status, created_at, updated_at, created_by and updated_by (nullable, linked to `people`)
