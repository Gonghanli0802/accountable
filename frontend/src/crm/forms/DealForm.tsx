import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import type { z } from 'zod'
import { Dialog } from '../../components/Dialog'
import { Field } from '../../components/Field'
import { Select } from '../../components/Select'
import { todayISO } from '../../lib/dates'
import { useContacts, useOrganizations, useSaveDeal } from '../queries'
import { dealSchema, type DealValues } from '../schemas'
import { STAGES, isOpen, usualProbability } from '../stages'
import type { Deal, StageKey } from '../types'
import { FormFooter } from './FormFooter'
import { showServerErrors } from './serverErrors'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  deal?: Deal
  /** For "Add deal" in a pipeline column. */
  stage?: StageKey
  /** For "Add deal" on an organization's page. */
  organizationId?: number
  onSaved?: (deal: Deal) => void
}

export function DealForm({ open, onOpenChange, deal, stage, organizationId, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={deal ? 'Edit deal' : 'Add deal'}>
      <DealFields
        deal={deal}
        stage={stage}
        organizationId={organizationId}
        onDone={(saved) => (onOpenChange(false), saved && onSaved?.(saved))}
      />
    </Dialog>
  )
}

const STAGE_OPTIONS = STAGES.map((s) => ({ value: s.key, label: s.name }))

function DealFields({
  deal,
  stage = 'intro_call',
  organizationId,
  onDone,
}: {
  deal?: Deal
  stage?: StageKey
  organizationId?: number
  onDone: (saved?: Deal) => void
}) {
  const save = useSaveDeal()
  const organizations = useOrganizations()
  const contacts = useContacts()
  const startStage = deal?.stage ?? stage
  const form = useForm<DealValues, unknown, z.output<typeof dealSchema>>({
    resolver: zodResolver(dealSchema),
    defaultValues: {
      name: deal?.name ?? '',
      organization_id: deal?.organization_id ? String(deal.organization_id) : organizationId ? String(organizationId) : '',
      contact_id: deal?.contact_id ? String(deal.contact_id) : '',
      stage: startStage,
      value: deal ? String(deal.value) : '',
      probability: String(deal?.probability ?? usualProbability(startStage)),
      close_date: deal?.close_date ?? (isOpen(startStage) ? '' : todayISO()),
    },
  })
  const { errors } = form.formState
  const chosenOrg = useWatch({ control: form.control, name: 'organization_id' })
  const chosenContact = useWatch({ control: form.control, name: 'contact_id' })

  // The main contact list only shows contacts of the organization chosen.
  const contactOptions = (contacts.data ?? [])
    .filter(
      (c) => String(c.organization_id) === chosenOrg || (deal && c.id === deal.contact_id && String(c.id) === chosenContact),
    )
    .map((c) => ({
      value: String(c.id),
      label: String(c.organization_id) === chosenOrg ? c.name : `${c.name} (${c.organization_name ?? 'no organization'})`,
    }))

  useEffect(() => {
    if (!contacts.data || !chosenContact) return
    const contact = contacts.data.find((c) => String(c.id) === chosenContact)
    const keepsOld = deal && contact?.id === deal.contact_id && String(deal.organization_id) === chosenOrg
    if (contact && String(contact.organization_id) !== chosenOrg && !keepsOld) form.setValue('contact_id', '')
  }, [chosenOrg, chosenContact, contacts.data, deal, form])

  const submit = form.handleSubmit((body) =>
    save.mutate(
      { id: deal?.id, body },
      {
        onSuccess: (saved) => onDone(saved),
        onError: (error) => showServerErrors(error, form.setError, Object.keys(body)),
      },
    ),
  )
  const orgOptions = (organizations.data ?? []).map((o) => ({ value: String(o.id), label: o.name }))
  return (
    <form onSubmit={submit} noValidate>
      <Field id="deal-name" label="Name" error={errors.name?.message}>
        <input className="input" autoFocus {...form.register('name')} />
      </Field>
      <div className="field-row">
        <Field id="deal-organization" label="Organization" error={errors.organization_id?.message}>
          <Controller
            control={form.control}
            name="organization_id"
            render={({ field }) => (
              <Select
                id="deal-organization"
                invalid={Boolean(errors.organization_id)}
                aria-describedby={errors.organization_id ? 'deal-organization-error' : undefined}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
                options={orgOptions}
                placeholder={organizations.isPending ? 'Loading…' : 'Choose an organization'}
              />
            )}
          />
        </Field>
        <Field id="deal-contact" label="Main contact" error={errors.contact_id?.message}>
          <Controller
            control={form.control}
            name="contact_id"
            render={({ field }) => (
              <Select
                id="deal-contact"
                invalid={Boolean(errors.contact_id)}
                aria-describedby={errors.contact_id ? 'deal-contact-error' : undefined}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
                options={contactOptions}
                disabled={!chosenOrg}
                placeholder={
                  !chosenOrg
                    ? 'Choose the organization first'
                    : contactOptions.length
                      ? 'Choose a contact'
                      : 'No contacts here yet'
                }
              />
            )}
          />
        </Field>
      </div>
      <div className="field-row">
        <Field id="deal-stage" label="Stage" error={errors.stage?.message}>
          <Controller
            control={form.control}
            name="stage"
            render={({ field }) => (
              <Select
                id="deal-stage"
                invalid={Boolean(errors.stage)}
                aria-describedby={errors.stage ? 'deal-stage-error' : undefined}
                value={field.value}
                onChange={(value) => {
                  field.onChange(value)
                  // A new stage fills in its usual probability, and Won or Lost fill in today's close date.
                  // Choosing the deal's own stage again puts back what it had.
                  const key = value as StageKey
                  if (deal && key === deal.stage) {
                    form.setValue('probability', String(deal.probability))
                    form.setValue('close_date', deal.close_date)
                    return
                  }
                  form.setValue('probability', String(usualProbability(key)))
                  if (!isOpen(key)) form.setValue('close_date', todayISO())
                }}
                onBlur={field.onBlur}
                ref={field.ref}
                options={STAGE_OPTIONS}
              />
            )}
          />
        </Field>
        <Field id="deal-close-date" label="Close date" error={errors.close_date?.message}>
          <input className="input" type="date" {...form.register('close_date')} />
        </Field>
      </div>
      <div className="field-row">
        <Field id="deal-value" label="Value (USD)" error={errors.value?.message}>
          <input className="input mono" inputMode="numeric" placeholder="48000" {...form.register('value')} />
        </Field>
        <Field id="deal-probability" label="Probability of close (%)" error={errors.probability?.message}>
          <input className="input mono" inputMode="numeric" {...form.register('probability')} />
        </Field>
      </div>
      <FormFooter error={errors.root?.server?.message} pending={save.isPending} onCancel={() => onDone()} />
    </form>
  )
}
