/** Types for every CRM reply. Dates are `YYYY-MM-DD`; dates with times are ISO 8601 without a zone. */

// TypeScript can't read literal types from shared/stages.json, so the type lists the keys itself.
// stages.test.ts checks that this list and the JSON file agree.
export type StageKey =
  | 'intro_call'
  | 'follow_up_intro_call'
  | 'demo'
  | 'pilot_planning_pricing'
  | 'pilot_results'
  | 'procurement_contracting'
  | 'won'
  | 'lost'

export type ContactStatus = 'lead' | 'qualified' | 'customer'
export type ActivityType = 'note' | 'call' | 'email' | 'stage_change'

type Stamps = { id: number; created_at: string; updated_at: string }

/** Who added a record and who last changed it, as shown names, or null (nobody, or not changed yet). */
export type Who = { added_by: string | null; changed_by: string | null }

export type Organization = Stamps & {
  name: string
  website: string | null
  industry: string | null
  notes: string | null
}

export type OrganizationListItem = Organization & {
  contact_count: number
  open_deal_count: number
  open_pipeline: number
}

export type OrganizationDetail = Organization &
  Who & {
    contacts: {
      id: number
      name: string
      job_title: string | null
      status: ContactStatus
      email: string
    }[]
    deals: {
      id: number
      name: string
      stage: StageKey
      value: number
      probability: number
      close_date: string
    }[]
  }

export type Contact = Stamps & {
  organization_id: number | null
  organization_name: string | null
  name: string
  email: string
  phone: string | null
  job_title: string | null
  status: ContactStatus
}

export type ContactDetail = Contact &
  Who & {
    deals: {
      id: number
      name: string
      stage: StageKey
      value: number
      probability: number
      close_date: string
      organization_id: number | null
      organization_name: string | null
    }[]
  }

export type Deal = Stamps &
  Who & {
    organization_id: number | null
    contact_id: number | null
    name: string
    stage: StageKey
    value: number
    probability: number
    close_date: string
    position: number
    lost_at_stage: StageKey | null
    organization_name: string | null
    contact_name: string | null
    contact_organization_id: number | null
    contact_organization_name: string | null
  }

export type Activity = Stamps &
  Who & {
    contact_id: number | null
    deal_id: number | null
    type: ActivityType
    description: string
    occurred_at: string
    follow_up_date: string | null
    done: boolean
    from_stage: StageKey | null
    to_stage: StageKey | null
    contact_name: string | null
    deal_name: string | null
  }

export type FunnelCount = {
  stage: StageKey
  reached: number
  value: number
  still_here: number
  lost_here: number
}

export type MonthCount = {
  month: string
  revenue_won: number
  deals_won: number
  deals_lost: number
}

export type Dashboard = {
  today: string
  figures: {
    revenue_won_this_month: number
    revenue_won_last_month: number
    open_pipeline: number
    open_deal_count: number
    expected_revenue: number
    overdue_follow_ups: number
    oldest_overdue: string | null
  }
  months: MonthCount[]
  funnel: FunnelCount[]
  follow_ups: { overdue: Activity[]; today: Activity[]; coming_up: Activity[] }
  recent: Activity[]
}

export type RecordKind = 'organization' | 'contact' | 'deal' | 'activity'

export type DeletePreview = {
  kind: RecordKind
  id: number
  name: string
  deletes: { deals: number; activities: number }
  keeps: { contacts: number; deals: number }
}
