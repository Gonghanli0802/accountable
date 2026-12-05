import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import type { z } from 'zod'
import { Dialog } from '../../components/Dialog'
import { Field } from '../../components/Field'
import { Select } from '../../components/Select'
import { STATUS_LABELS } from '../badges'
import { useOrganizations, useSaveContact } from '../queries'
import { contactSchema, type ContactValues } from '../schemas'
import type { Contact } from '../types'
import { FormFooter } from './FormFooter'
import { showServerErrors } from './serverErrors'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  contact?: Contact
  /** For "Add contact" on an organization's page. */
  organizationId?: number
  onSaved?: (contact: Contact) => void
}

export function ContactForm({ open, onOpenChange, contact, organizationId, onSaved }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? 'Edit contact' : 'Add contact'}
    >
      <ContactFields
        contact={contact}
        organizationId={organizationId}
        onDone={(saved) => (onOpenChange(false), saved && onSaved?.(saved))}
      />
    </Dialog>
  )
}

const STATUS_OPTIONS = Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))

const idValue = (id?: number | null) => (id ? String(id) : '')

/** The form's starting values: the contact's own, or a new lead (in the organization given). */
function contactDefaults(contact?: Contact, organizationId?: number): ContactValues {
  if (!contact) {
    return {
      name: '',
      email: '',
      phone: '',
      job_title: '',
      organization_id: idValue(organizationId),
      status: 'lead',
    }
  }
  return {
    name: contact.name,
    email: contact.email,
    phone: contact.phone ?? '',
    job_title: contact.job_title ?? '',
    organization_id: idValue(contact.organization_id),
    status: contact.status,
  }
}

function ContactFields({
  contact,
  organizationId,
  onDone,
}: {
  contact?: Contact
  organizationId?: number
  onDone: (saved?: Contact) => void
}) {
  const save = useSaveContact()
  const organizations = useOrganizations()
  const form = useForm<ContactValues, unknown, z.output<typeof contactSchema>>({
    resolver: zodResolver(contactSchema),
    defaultValues: contactDefaults(contact, organizationId),
  })
  const { errors } = form.formState
  const submit = form.handleSubmit((body) =>
    save.mutate(
      { id: contact?.id, body },
      {
        onSuccess: (saved) => onDone(saved),
        onError: (error) => showServerErrors(error, form.setError, Object.keys(body)),
      },
    ),
  )
  const orgOptions = (organizations.data ?? []).map((o) => ({ value: String(o.id), label: o.name }))
  return (
    <form onSubmit={submit} noValidate>
      <Field id="contact-name" label="Name" error={errors.name?.message}>
        <input className="input" data-autofocus {...form.register('name')} />
      </Field>
      <Field id="contact-organization" label="Organization" error={errors.organization_id?.message}>
        <Controller
          control={form.control}
          name="organization_id"
          render={({ field }) => (
            <Select
              id="contact-organization"
              invalid={Boolean(errors.organization_id)}
              aria-describedby={errors.organization_id ? 'contact-organization-error' : undefined}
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
      <div className="field-row">
        <Field id="contact-email" label="Email" error={errors.email?.message}>
          <input className="input" type="email" {...form.register('email')} />
        </Field>
        <Field id="contact-phone" label="Phone" optional error={errors.phone?.message}>
          <input className="input" type="tel" {...form.register('phone')} />
        </Field>
      </div>
      <div className="field-row">
        <Field id="contact-job-title" label="Job title" optional error={errors.job_title?.message}>
          <input className="input" {...form.register('job_title')} />
        </Field>
        <Field id="contact-status" label="Status" error={errors.status?.message}>
          <Controller
            control={form.control}
            name="status"
            render={({ field }) => (
              <Select
                id="contact-status"
                invalid={Boolean(errors.status)}
                aria-describedby={errors.status ? 'contact-status-error' : undefined}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
                options={STATUS_OPTIONS}
              />
            )}
          />
        </Field>
      </div>
      <FormFooter
        error={errors.root?.server?.message}
        pending={save.isPending}
        onCancel={() => onDone()}
      />
    </form>
  )
}
