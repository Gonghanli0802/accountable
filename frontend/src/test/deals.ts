// Deals for tests, open and due far ahead unless a test says otherwise.
import type { Deal } from '../crm/types'

const FUTURE = '2099-12-31'

let nextId = 1

export function makeDeal(fields: Partial<Deal> & Pick<Deal, 'name' | 'stage'>): Deal {
  const id = fields.id ?? nextId++
  return {
    added_by: null,
    changed_by: null,
    id,
    created_at: '2026-11-01T09:00:00',
    updated_at: '2026-11-01T09:00:00',
    organization_id: 1,
    contact_id: 1,
    value: 10_000,
    probability: 5,
    close_date: FUTURE,
    position: 0,
    lost_at_stage: null,
    organization_name: 'Harbor Clinic',
    contact_name: 'Ana Ruiz',
    contact_organization_id: 1,
    contact_organization_name: 'Harbor Clinic',
    ...fields,
  }
}
