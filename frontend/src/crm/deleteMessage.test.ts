import { describe, expect, it } from 'vitest'
import { deleteMessage } from './deleteMessage'
import type { DeletePreview } from './types'

function preview(
  kind: DeletePreview['kind'],
  name: string,
  deals = 0,
  activities = 0,
  contactsKept = 0,
  dealsKept = 0,
): DeletePreview {
  return {
    kind,
    id: 1,
    name,
    deletes: { deals, activities },
    keeps: { contacts: contactsKept, deals: dealsKept },
  }
}

describe('deleteMessage', () => {
  it('gives the spec’s example word for word', () => {
    expect(deleteMessage(preview('organization', 'Lakeside Cardiac Rehab', 2, 9, 3))).toEqual({
      sentence:
        'Delete Lakeside Cardiac Rehab? This also deletes 2 deals and 9 activities. 3 contacts will be kept, with no organization.',
      button: 'Delete organization',
    })
  })
  it('leaves out zero counts', () => {
    expect(deleteMessage(preview('organization', 'Empty')).sentence).toBe('Delete Empty?')
    expect(deleteMessage(preview('organization', 'Some', 0, 0, 2)).sentence).toBe(
      'Delete Some? 2 contacts will be kept, with no organization.',
    )
    expect(deleteMessage(preview('deal', 'Pilot', 0, 3)).sentence).toBe(
      'Delete Pilot? This also deletes 3 activities.',
    )
  })
  it('words one and many correctly', () => {
    expect(deleteMessage(preview('organization', 'A', 1, 1, 1)).sentence).toBe(
      'Delete A? This also deletes 1 deal and 1 activity. 1 contact will be kept, with no organization.',
    )
    expect(deleteMessage(preview('contact', 'Ana', 0, 2, 0, 1)).sentence).toBe(
      'Delete Ana? This also deletes 2 activities. 1 deal will be kept, with no main contact.',
    )
    expect(deleteMessage(preview('contact', 'Ana', 0, 0, 0, 2)).sentence).toBe(
      'Delete Ana? 2 deals will be kept, with no main contact.',
    )
  })
  it('labels the button for each kind of record', () => {
    expect(deleteMessage(preview('contact', 'Ana')).button).toBe('Delete contact')
    expect(deleteMessage(preview('deal', 'Pilot')).button).toBe('Delete deal')
    expect(deleteMessage(preview('activity', 'Called')).button).toBe('Delete activity')
    expect(deleteMessage(preview('activity', 'Called')).sentence).toBe(
      'Delete the activity "Called"?',
    )
    const long =
      'Walked through the pilot results with the whole clinical team, then agreed next steps'
    expect(deleteMessage(preview('activity', long)).sentence).toBe(
      'Delete the activity "Walked through the pilot results with the whole clinical…"?',
    )
  })
  it('cuts a long description with no spaces at the limit', () => {
    expect(deleteMessage(preview('activity', 'x'.repeat(80))).sentence).toBe(
      `Delete the activity "${'x'.repeat(59)}…"?`,
    )
  })
})
