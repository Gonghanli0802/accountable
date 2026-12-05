import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import { Dialog } from '../../components/Dialog'
import { Field } from '../../components/Field'
import { useSaveOrganization } from '../queries'
import { organizationSchema, type OrganizationValues } from '../schemas'
import type { Organization } from '../types'
import { FormFooter } from './FormFooter'
import { showServerErrors } from './serverErrors'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  organization?: Organization
  onSaved?: (organization: Organization) => void
}

export function OrganizationForm({ open, onOpenChange, organization, onSaved }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? 'Edit organization' : 'Add organization'}
    >
      <OrganizationFields
        organization={organization}
        onDone={(saved) => (onOpenChange(false), saved && onSaved?.(saved))}
      />
    </Dialog>
  )
}

function OrganizationFields({
  organization,
  onDone,
}: {
  organization?: Organization
  onDone: (saved?: Organization) => void
}) {
  const save = useSaveOrganization()
  const form = useForm<OrganizationValues, unknown, z.output<typeof organizationSchema>>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: organization?.name ?? '',
      website: organization?.website ?? '',
      industry: organization?.industry ?? '',
      notes: organization?.notes ?? '',
    },
  })
  const { errors } = form.formState
  const submit = form.handleSubmit((body) =>
    save.mutate(
      { id: organization?.id, body },
      {
        onSuccess: (saved) => onDone(saved),
        onError: (error) => showServerErrors(error, form.setError, Object.keys(body)),
      },
    ),
  )
  return (
    <form onSubmit={submit} noValidate>
      <Field id="org-name" label="Name" error={errors.name?.message}>
        <input className="input" data-autofocus {...form.register('name')} />
      </Field>
      <Field id="org-website" label="Website" optional error={errors.website?.message}>
        <input className="input" placeholder="lakesidecardiac.org" {...form.register('website')} />
      </Field>
      <Field id="org-industry" label="Industry" optional error={errors.industry?.message}>
        <input className="input" placeholder="Cardiac rehab" {...form.register('industry')} />
      </Field>
      <Field id="org-notes" label="Notes" optional error={errors.notes?.message}>
        <textarea className="input" rows={4} {...form.register('notes')} />
      </Field>
      <FormFooter
        error={errors.root?.server?.message}
        pending={save.isPending}
        onCancel={() => onDone()}
      />
    </form>
  )
}
