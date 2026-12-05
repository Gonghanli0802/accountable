import { act, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi, reply } from '../test/api'
import { renderWithProviders } from '../test/render'
import { DeleteRecord } from './DeleteRecord'
import type { DeletePreview, RecordKind } from './types'

const lakesidePreview: DeletePreview = {
  kind: 'organization',
  id: 2,
  name: 'Lakeside Cardiac',
  deletes: { deals: 2, activities: 5 },
  keeps: { contacts: 3, deals: 0 },
}

/** A page with a Delete button that opens the dialog, the way record pages use it. */
function DeletePage(props: {
  kind: RecordKind
  id: number
  name?: string
  onDeleted?: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Delete
      </button>
      <DeleteRecord open={open} onOpenChange={setOpen} {...props} />
    </>
  )
}

async function openDialog(props: Parameters<typeof DeletePage>[0]) {
  const onDeleted = vi.fn()
  const view = renderWithProviders(<DeletePage onDeleted={onDeleted} {...props} />)
  await view.user.click(screen.getByRole('button', { name: 'Delete' }))
  return { ...view, onDeleted, dialog: screen.getByRole('dialog') }
}

afterEach(() => {
  // Sonner keeps its toasts between tests; a toast left over would show in the next one.
  act(() => {
    toast.dismiss()
  })
  vi.unstubAllGlobals()
})

describe('DeleteRecord', () => {
  it('says what else goes and what stays, from the delete preview', async () => {
    mockApi({ 'GET /organizations/2/delete-preview': lakesidePreview })
    const { dialog } = await openDialog({ kind: 'organization', id: 2 })

    expect(dialog).toHaveAccessibleName('Delete organization')
    expect(
      await within(dialog).findByText(
        'Delete Lakeside Cardiac? This also deletes 2 deals and 5 activities. 3 contacts will be kept, with no organization.',
      ),
    ).toBeInTheDocument()
  })

  it('waits for the counts before it can delete', async () => {
    let sendPreview: (reply: Response) => void = () => {}
    vi.stubGlobal('fetch', () => new Promise<Response>((resolve) => (sendPreview = resolve)))
    const { dialog } = await openDialog({ kind: 'organization', id: 2 })

    expect(within(dialog).getByText('Counting the linked records…')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Delete organization' })).toBeDisabled()
    sendPreview(Response.json(lakesidePreview))
    await within(dialog).findByText(/Delete Lakeside Cardiac\?/)
    expect(within(dialog).getByRole('button', { name: 'Delete organization' })).toBeEnabled()
  })

  it('deletes the record, closes and says so', async () => {
    const remove = vi.fn(() => lakesidePreview)
    mockApi({
      'GET /organizations/2/delete-preview': lakesidePreview,
      'DELETE /organizations/2': remove,
    })
    const { user, dialog, onDeleted } = await openDialog({ kind: 'organization', id: 2 })

    await within(dialog).findByText(/Delete Lakeside Cardiac\?/)
    await user.click(within(dialog).getByRole('button', { name: 'Delete organization' }))

    expect(await screen.findByText('Organization deleted')).toBeInTheDocument()
    expect(remove).toHaveBeenCalled()
    expect(onDeleted).toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('asks about an activity by its description, with no preview', async () => {
    const remove = vi.fn(() => ({}))
    const fetchMock = mockApi({ 'DELETE /activities/7': remove })
    const { user, dialog } = await openDialog({
      kind: 'activity',
      id: 7,
      name: 'Called about pricing',
    })

    expect(dialog).toHaveAccessibleName('Delete activity')
    expect(within(dialog).getByText('Delete the activity "Called about pricing"?')).toBeVisible()
    await user.click(within(dialog).getByRole('button', { name: 'Delete activity' }))

    expect(await screen.findByText('Activity deleted')).toBeInTheDocument()
    expect(remove).toHaveBeenCalled()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows why the server refused, and forgets it once closed', async () => {
    mockApi({
      'GET /deals/3/delete-preview': { ...lakesidePreview, kind: 'deal', id: 3, name: 'Pilot' },
      'DELETE /deals/3': reply(409, { detail: 'This deal changed while you were looking' }),
    })
    const { user, dialog, onDeleted } = await openDialog({ kind: 'deal', id: 3 })

    await within(dialog).findByText(/Delete Pilot\?/)
    await user.click(within(dialog).getByRole('button', { name: 'Delete deal' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'This deal changed while you were looking',
    )
    expect(onDeleted).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await screen.findByText(/Delete Pilot\?/)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it("says it couldn't load the counts", async () => {
    mockApi({ 'GET /contacts/4/delete-preview': reply(500) })
    const { dialog } = await openDialog({ kind: 'contact', id: 4 })

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      "Couldn't load. Check that Accountable is running and try again.",
    )
    expect(within(dialog).getByRole('button', { name: 'Delete contact' })).toBeDisabled()
  })

  it('says the record has gone when its preview is not found', async () => {
    mockApi({ 'GET /contacts/4/delete-preview': reply(404, { detail: 'Not found' }) })
    const { dialog } = await openDialog({ kind: 'contact', id: 4 })

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'This record no longer exists. Refresh the page.',
    )
  })
})
