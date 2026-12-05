import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import type { z } from 'zod'
import { Dialog } from '../../components/Dialog'
import { Field } from '../../components/Field'
import { Select } from '../../components/Select'
import { isoToDateTimeInput, toDateTimeInput } from '../../lib/dates'
import { useSaveActivity } from '../queries'
import { activitySchema, type ActivityValues } from '../schemas'
import type { Activity } from '../types'
import { FormFooter } from './FormFooter'
import { showServerErrors } from './serverErrors'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  activity?: Activity
  /** Where a new activity is logged: on a contact, or on a deal (and its main contact). */
  on?: { contactId: number } | { dealId: number }
}

export function ActivityForm({ open, onOpenChange, activity, on }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={activity ? 'Edit activity' : 'Log activity'}
    >
      <ActivityFields activity={activity} on={on} onDone={() => onOpenChange(false)} />
    </Dialog>
  )
}

const TYPE_OPTIONS = [
  { value: 'note', label: 'Note' },
  { value: 'call', label: 'Call' },
  { value: 'email', label: 'Email' },
]
const STAGE_CHANGE_OPTION = [{ value: 'stage_change', label: 'Stage change' }]

function ActivityFields({
  activity,
  on,
  onDone,
}: {
  activity?: Activity
  on?: Props['on']
  onDone: () => void
}) {
  const save = useSaveActivity()
  const isStageChange = activity?.type === 'stage_change'
  const form = useForm<ActivityValues, unknown, z.output<typeof activitySchema>>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      type: activity?.type ?? 'note',
      description: activity?.description ?? '',
      occurred_at: activity ? isoToDateTimeInput(activity.occurred_at) : toDateTimeInput(),
      follow_up_date: activity?.follow_up_date ?? '',
    },
  })
  const { errors } = form.formState
  const submit = form.handleSubmit((values) => {
    const { type, ...rest } = values
    // A stage change keeps its type, so it isn't sent.
    const body: Record<string, unknown> = isStageChange ? rest : { type, ...rest }
    if (!activity && on)
      Object.assign(body, 'contactId' in on ? { contact_id: on.contactId } : { deal_id: on.dealId })
    save.mutate(
      { id: activity?.id, body },
      {
        onSuccess: () => onDone(),
        onError: (error) => showServerErrors(error, form.setError, Object.keys(values)),
      },
    )
  })
  return (
    <form onSubmit={submit} noValidate>
      <div className="field-row">
        <Field id="activity-type" label="Type" error={errors.type?.message}>
          <Controller
            control={form.control}
            name="type"
            render={({ field }) => (
              <Select
                id="activity-type"
                invalid={Boolean(errors.type)}
                aria-describedby={errors.type ? 'activity-type-error' : undefined}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
                options={isStageChange ? STAGE_CHANGE_OPTION : TYPE_OPTIONS}
                disabled={isStageChange}
              />
            )}
          />
        </Field>
        <Field id="activity-occurred-at" label="Date and time" error={errors.occurred_at?.message}>
          <input className="input" type="datetime-local" {...form.register('occurred_at')} />
        </Field>
      </div>
      <Field id="activity-description" label="Description" error={errors.description?.message}>
        <textarea className="input" rows={4} data-autofocus {...form.register('description')} />
      </Field>
      <Field
        id="activity-follow-up"
        label="Follow-up date"
        optional
        error={errors.follow_up_date?.message}
      >
        <input className="input" type="date" {...form.register('follow_up_date')} />
      </Field>
      <FormFooter error={errors.root?.server?.message} pending={save.isPending} onCancel={onDone} />
    </form>
  )
}
